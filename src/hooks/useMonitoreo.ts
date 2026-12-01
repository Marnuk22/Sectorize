import { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { SesionActiva, MetricasPagina, VisitaPorDia } from '../types';

const VISITOR_KEY = 'vallis_visitor_id';
const LATIDO_MS = 30_000; // cada 30 s avisa que sigue conectado
const SESION_VIGENTE_MIN = 3; // se considera "activo" si latió en los últimos 3 min

// =====================================================================
// 1) TRACKING GLOBAL — corre para TODOS los usuarios autenticados
// Registra una visita por carga de pestaña y un heartbeat cada 30 s.
// =====================================================================
export function useTracking() {
    const { user, local } = useAuth();
    const [visitorId, setVisitorId] = useState<string | null>(null);
    const visitorIdRef = useRef<string | null>(null);

    const rutaActual = useCallback(() => window.location.pathname + window.location.search, []);

    // visitor id persistente por dispositivo (una visita = un navegador)
    useEffect(() => {
        let vid = localStorage.getItem(VISITOR_KEY);
        if (!vid) {
            vid = crypto.randomUUID();
            try {
                localStorage.setItem(VISITOR_KEY, vid);
            } catch { /* localStorage no disponible */ }
        }
        visitorIdRef.current = vid;
        setVisitorId(vid);
    }, []);

    // registrar una visita al montar y cuando cambia el usuario
    useEffect(() => {
        if (!visitorIdRef.current || !user) return;
        const vid = visitorIdRef.current;
        (async () => {
            try {
                await supabase
                    .from('eventos_visita')
                    .insert({
                        visitor_id: vid,
                        user_id: user.id,
                        local_id: local?.id ?? null,
                        nombre_local: local?.nombre ?? null,
                        negocio_id: local?.negocio_id ?? null,
                        ruta: rutaActual(),
                    });
            } catch {
                // Si la tabla no existe (migración no aplicada), falla silenciosamente
            }
        })();
    }, [visitorIdRef.current, user?.id, local?.id, local?.nombre, local?.negocio_id, rutaActual]);

    // heartbeat cada 30 s: avisa que el usuario sigue usando la app
    const latido = useCallback(async () => {
        if (!user) return;
        try {
            await supabase
                .from('sesiones_activas')
                .upsert(
                    {
                        user_id: user.id,
                        nombre_usuario:
                            user.user_metadata?.full_name || user.email?.split('@')[0] || 'usuario',
                        local_id: local?.id ?? null,
                        nombre_local: local?.nombre ?? null,
                        negocio_id: local?.negocio_id ?? null,
                        ruta: rutaActual(),
                        actualizado_at: new Date().toISOString(),
                    },
                    { onConflict: 'user_id' }
                );
        } catch {
            // Si la tabla no existe, falla silenciosamente
        }
    }, [user, local?.id, local?.nombre, local?.negocio_id, rutaActual]);

    useEffect(() => {
        if (!user) return;
        latido();
        const timer = setInterval(latido, LATIDO_MS);
        return () => clearInterval(timer);
    }, [latido, user]);

    return { visitorId };
}

// =====================================================================
// 2) MÉTRICAS GLOBALES — lectura de TODOS los usuarios (sin filtro negocio)
// Usado solo por el dashboard de dev (locales autorizados en .env).
// =====================================================================
export function useMetricasGlobales() {
    const [sesionesActivas, setSesionesActivas] = useState<SesionActiva[]>([]);
    const [metricas, setMetricas] = useState<MetricasPagina>({
        visitantesUnicos: 0,
        visitasTotales: 0,
        visitasHoy: 0,
    });
    const [visitasPorDia, setVisitasPorDia] = useState<VisitaPorDia[]>([]);
    const [cargando, setCargando] = useState(true);
    const [tiempoTotalMinutos, setTiempoTotalMinutos] = useState(0);

    const cargarTodo = useCallback(async () => {
        try {
            // --- sesiones activas (últimos 3 min) ---
            const desde = new Date(Date.now() - SESION_VIGENTE_MIN * 60 * 1000).toISOString();
            const { data: sesiones } = await supabase
                .from('sesiones_activas')
                .select('*')
                .gt('ultimo_latido', desde)
                .order('ultimo_latido', { ascending: false });
            setSesionesActivas((sesiones ?? []) as SesionActiva[]);

            // tiempo total acumulado hoy (suma de duraciones de sesiones activas hoy)
            const hoyInicio = new Date();
            hoyInicio.setHours(0, 0, 0, 0);
            let totalMin = 0;
            for (const s of sesiones ?? []) {
                const inicio = new Date(s.creado_at).getTime();
                const fin = new Date(s.ultimo_latido).getTime();
                if (inicio >= hoyInicio.getTime()) {
                    totalMin += Math.max(0, (fin - inicio) / 1000 / 60);
                }
            }
            setTiempoTotalMinutos(Math.round(totalMin));

            // --- eventos de visita (últimos 7 días) ---
            const sieteDias = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
            const { data: eventos } = await supabase
                .from('eventos_visita')
                .select('visitor_id, creado_at')
                .gte('creado_at', sieteDias.toISOString())
                .order('creado_at', { ascending: false });

            const evts = eventos ?? [];
            const hoy = evts.filter((e) => new Date(e.creado_at) >= hoyInicio);

            const visitantesUnicos = new Set(evts.map((e) => e.visitor_id)).size;
            const visitasTotales = evts.length;
            const visitasHoy = hoy.length;

            setMetricas({ visitantesUnicos, visitasTotales, visitasHoy });

            // serie de los últimos 7 días para el gráfico
            const porDia = new Map<string, { visitantes: number; visitas: number }>();
            for (let i = 6; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                porDia.set(d.toISOString().slice(0, 10), { visitantes: 0, visitas: 0 });
            }
            const visitantesPorDia = new Map<string, Set<string>>();
            for (const e of evts) {
                const dia = e.creado_at.slice(0, 10);
                const entrada = porDia.get(dia);
                if (entrada) {
                    entrada.visitas += 1;
                    if (!visitantesPorDia.has(dia)) visitantesPorDia.set(dia, new Set());
                    visitantesPorDia.get(dia)!.add(e.visitor_id);
                }
            }
            for (const [dia, set] of visitantesPorDia) {
                const entrada = porDia.get(dia);
                if (entrada) entrada.visitantes = set.size;
            }

            setVisitasPorDia(Array.from(porDia.entries()).map(([dia, v]) => ({ dia, ...v })));
        } catch (err) {
            console.warn('[Monitoreo] No se pudieron leer métricas globales:', (err as Error).message);
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        cargarTodo();
        const t = setInterval(cargarTodo, 60_000);
        return () => clearInterval(t);
    }, [cargarTodo]);

    return { sesionesActivas, metricas, visitasPorDia, cargando, tiempoTotalMinutos };
}
