import { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { SesionActiva, MetricasPagina, VisitaPorDia } from '../types';

const VISITOR_KEY = 'vallis_visitor_id';
const LATIDO_MS = 30_000; // cada 30 s avisa que sigue conectado
const SESION_VIGENTE_MIN = 3; // se considera "activo" si latió en los últimos 3 min

// Fecha YYYY-MM-DD en hora local (no UTC), para agrupar visitas por día.
function diaLocal(fecha: Date | string): string {
    const d = typeof fecha === 'string' ? new Date(fecha) : fecha;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dia}`;
}

// =====================================================================
// 1) TRACKING GLOBAL — corre para TODOS los usuarios autenticados
// Registra una visita por carga de pestaña y un heartbeat cada 30 s.
// =====================================================================
export function useTracking() {
    const { user, local } = useAuth();
    // visitor id persistente por dispositivo (una visita = un navegador)
    const [visitorId] = useState<string | null>(() => {
        let vid = localStorage.getItem(VISITOR_KEY);
        if (!vid) {
            vid = crypto.randomUUID();
            try {
                localStorage.setItem(VISITOR_KEY, vid);
            } catch { /* localStorage no disponible */ }
        }
        return vid;
    });
    const visitaRegistradaRef = useRef(false);
    const creadoAtRef = useRef<string | null>(null);
    const primerLatidoRef = useRef(false);

    const userId = user?.id;
    const nombreUsuario =
        user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'usuario';

    const rutaActual = useCallback(() => window.location.pathname + window.location.search, []);

    // registrar una visita al montar (una sola vez por pestaña)
    useEffect(() => {
        if (!visitorId || !userId || visitaRegistradaRef.current) return;
        visitaRegistradaRef.current = true;

        const registrarVisita = async () => {
            const { error } = await supabase.from('eventos_visita').insert({
                visitor_id: visitorId,
                user_id: userId,
                local_id: local?.id ?? null,
                negocio_id: local?.negocio_id ?? null,
                ruta: rutaActual(),
            });

            if (error) {
                // permitir reintento en el próximo cambio de dependencias
                visitaRegistradaRef.current = false;
                console.error('[Monitoreo] Error visita:', error.message, error);
            } else {
                console.log('[Monitoreo] Visita registrada OK');
            }
        };

        void registrarVisita();
    }, [visitorId, userId, local?.id, local?.negocio_id, rutaActual]);

    // heartbeat cada 30 s: avisa que el usuario sigue usando la app
    const latido = useCallback(async () => {
        if (!userId || document.visibilityState !== 'visible') return;

        const ahora = new Date();
        const ahoraISO = ahora.toISOString();

        // En el primer latido, si la sesión viene de un día anterior, la
        // reiniciamos para que "tiempo de uso hoy" no arrastre días previos.
        if (!primerLatidoRef.current) {
            primerLatidoRef.current = true;
            const hoyInicio = new Date(ahora);
            hoyInicio.setHours(0, 0, 0, 0);

            const { data: existente, error: errorLectura } = await supabase
                .from('sesiones_activas')
                .select('creado_at')
                .eq('user_id', userId)
                .maybeSingle();

            if (errorLectura) {
                console.warn(
                    '[Monitoreo] No se pudo leer la sesión previa:',
                    errorLectura.message
                );
            } else if (!existente || new Date(existente.creado_at) < hoyInicio) {
                creadoAtRef.current = ahoraISO;
            }
        }

        const payload: Record<string, unknown> = {
            user_id: userId,
            nombre_usuario: nombreUsuario,
            local_id: local?.id ?? null,
            nombre_local: local?.nombre ?? null,
            negocio_id: local?.negocio_id ?? null,
            ruta: rutaActual(),
            ultimo_latido: ahoraISO,
        };

        if (creadoAtRef.current) {
            payload.creado_at = creadoAtRef.current;
        }

        const { error } = await supabase
            .from('sesiones_activas')
            .upsert(payload, { onConflict: 'user_id' });

        if (error) {
            console.error('[Monitoreo] Error heartbeat:', error.message, error);
        } else {
            creadoAtRef.current = null;
            console.log('[Monitoreo] Heartbeat OK');
        }
    }, [userId, nombreUsuario, local?.id, local?.nombre, local?.negocio_id, rutaActual]);

    useEffect(() => {
        if (!userId) return;

        void latido();
        const timer = setInterval(() => { void latido(); }, LATIDO_MS);

        // Enviar latido inmediato cuando el usuario vuelve a la pestaña
        const handleVisibility = () => {
            if (document.visibilityState === 'visible') void latido();
        };
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [latido, userId]);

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
        visitantesHoy: 0,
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
            const { data: sesiones, error: errorSesiones } = await supabase
                .from('sesiones_activas')
                .select('*')
                .gt('ultimo_latido', desde)
                .order('ultimo_latido', { ascending: false });

            if (errorSesiones) throw errorSesiones;

            const listaSesiones = (sesiones ?? []) as SesionActiva[];
            setSesionesActivas(listaSesiones);

            // tiempo acumulado hoy de las sesiones que siguen activas
            const hoyInicio = new Date();
            hoyInicio.setHours(0, 0, 0, 0);
            let totalMin = 0;
            for (const s of listaSesiones) {
                const fin = new Date(s.ultimo_latido).getTime();
                if (fin < hoyInicio.getTime()) continue;
                const inicio = Math.max(
                    new Date(s.creado_at).getTime(),
                    hoyInicio.getTime()
                );
                totalMin += Math.max(0, (fin - inicio) / 1000 / 60);
            }
            setTiempoTotalMinutos(Math.round(totalMin));

            // --- eventos de visita (últimos 7 días) ---
            const sieteDias = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
            const { data: eventos, error: errorEventos } = await supabase
                .from('eventos_visita')
                .select('visitor_id, creado_at')
                .gte('creado_at', sieteDias.toISOString())
                .order('creado_at', { ascending: false });

            if (errorEventos) throw errorEventos;

            const evts = eventos ?? [];
            const hoy = evts.filter((e) => new Date(e.creado_at) >= hoyInicio);

            const visitantesUnicos = new Set(evts.map((e) => e.visitor_id)).size;
            const visitantesHoy = new Set(hoy.map((e) => e.visitor_id)).size;
            const visitasTotales = evts.length;
            const visitasHoy = hoy.length;

            setMetricas({
                visitantesUnicos,
                visitantesHoy,
                visitasTotales,
                visitasHoy,
            });

            // serie de los últimos 7 días para el gráfico
            const porDia = new Map<string, { visitantes: number; visitas: number }>();
            for (let i = 6; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                porDia.set(diaLocal(d), { visitantes: 0, visitas: 0 });
            }
            const visitantesPorDia = new Map<string, Set<string>>();
            for (const e of evts) {
                const dia = diaLocal(e.creado_at);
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
        // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial asíncrona
        cargarTodo();
        // Refresco rápido por si el primer latido todavía no llegó.
        const rapido = setTimeout(cargarTodo, 5_000);
        const t = setInterval(cargarTodo, 30_000);
        return () => {
            clearTimeout(rapido);
            clearInterval(t);
        };
    }, [cargarTodo]);

    return { sesionesActivas, metricas, visitasPorDia, cargando, tiempoTotalMinutos };
}
