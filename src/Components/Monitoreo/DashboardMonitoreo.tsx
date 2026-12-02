import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useMonitoreoContext } from '../../context/MonitoreoContext';
import { useMetricasGlobales } from '../../hooks/useMonitoreo';
import { puedeVerMonitoreo } from '../../lib/monitorDev';
import {
    Tarjeta,
    SeccionDatos,
    FilaDato,
    Etiqueta,
    Boton,
} from '../../Components/ui/ComponentesBase';
import {
    Users,
    Activity,
    TrendingUp,
    Clock,
    Monitor,
    AlertCircle,
    MapPin,
} from 'lucide-react';
import {
    ResponsiveContainer,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts';

function tiempoRelativo(fechaISO: string): string {
    const ahora = Date.now();
    const entonces = new Date(fechaISO).getTime();
    const diffSeg = Math.max(0, Math.floor((ahora - entonces) / 1000));
    if (diffSeg < 60) return 'ahora';
    const diffMin = Math.floor(diffSeg / 60);
    if (diffMin < 120) return `hace ${diffMin} min`;
    const diffHora = Math.floor(diffMin / 60);
    return `hace ${diffHora}h`;
}

function formatearTiempo(minutos: number): string {
    if (minutos < 60) return `${Math.round(minutos)} min`;
    const horas = Math.floor(minutos / 60);
    const mins = Math.round(minutos % 60);
    return mins > 0 ? `${horas}h ${mins}min` : `${horas}h`;
}

export function DashboardMonitoreo() {
    const { local } = useAuth();
    const { activo: trackingActivo } = useMonitoreoContext();
    const {
        sesionesActivas,
        metricas,
        visitasPorDia,
        cargando,
        tiempoTotalMinutos,
    } = useMetricasGlobales();
    const [mostrarAyuda, setMostrarAyuda] = useState(false);

    const esDev = puedeVerMonitoreo(local?.nombre, local?.id);

    if (!esDev) {
        return (
            <div className="h-full p-4 sm:p-6">
                <div className="flex flex-col items-center justify-center text-stone-400 py-10">
                    <AlertCircle size={40} className="mb-2 opacity-50" />
                    <p className="text-sm font-medium">Panel de desarrollador no disponible para este local.</p>
                </div>
            </div>
        );
    }

    if (cargando && sesionesActivas.length === 0 && metricas.visitasTotales === 0) {
        return (
            <div className="h-full p-4 sm:p-6">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-lg font-bold text-stone-800">Monitoreo global de Vallis</h2>
                    <Etiqueta tono="acento" icono={<Activity size={14} />}>
                        En vivo
                    </Etiqueta>
                </div>
                <div className="flex flex-col items-center justify-center text-stone-400 py-10">
                    <Monitor size={40} className="mb-2 opacity-50" />
                    <p className="text-sm font-medium">Cargando monitoreo global…</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full p-4 sm:p-6 space-y-6 overflow-y-auto">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-lg font-bold text-stone-800">Monitoreo global de Vallis</h2>
                    <p className="text-sm text-stone-500">
                        Uso de la app desde todos los dispositivos y locales.
                        {trackingActivo ? 'Tracking global activo.' : ''}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Etiqueta
                        tono={sesionesActivas.length > 0 ? 'exito' : 'neutral'}
                        icono={<Activity size={14} className="animate-pulse" />}
                    >
                        {sesionesActivas.length} conectado{sesionesActivas.length !== 1 ? 's' : ''}
                    </Etiqueta>
                    <Boton
                        variante="fantasma"
                        tamaño="sm"
                        onClick={() => setMostrarAyuda(!mostrarAyuda)}
                        icono={<AlertCircle size={16} />}
                    >
                        ¿Cómo se mide?
                    </Boton>
                </div>
            </div>

            {mostrarAyuda && (
                <Tarjeta tono="acento" padding="md" className="max-w-md">
                    <p className="text-xs text-stone-600 leading-relaxed mb-3">
                        Cada cliente que abre Vallis registra una <b>visita</b> (una por navegador, guardada en
                        localStorage) y envía un <b>latido</b> cada 30 s mientras está usando la app. Un usuario se
                        considera <b>activo</b> si latizó en los últimos 3 minutos.
                        <br /><br />
                        Esta vista es de <b>desarrollador</b>: muestra datos de TODOS los locales que usan Vallis,
                        no solo de {local?.nombre}. Solo los locales listados en
                        <code className="font-mono text-stone-700">VITE_DEV_MONITOR_LOCALS</code> pueden verla.
                        <br /><br />
                        La lectura global requiere que el usuario tenga
                        <code className="font-mono text-stone-700">app_metadata.dev_panel = true</code>.
                        Si no ves datos de otros usuarios, cerrá sesión y volvé a entrar para refrescar el token.
                    </p>
                </Tarjeta>
            )}

            {/* Métricas principales globales */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <SeccionDatos
                    etiqueta="Usuarios activos (global)"
                    valor={sesionesActivas.length}
                    icono={<Users size={18} />}
                    tono={sesionesActivas.length > 0 ? 'exito' : 'neutral'}
                />
                <SeccionDatos
                    etiqueta="Tiempo de uso hoy"
                    valor={formatearTiempo(tiempoTotalMinutos)}
                    icono={<Clock size={18} />}
                    tono="acento"
                />
                <SeccionDatos
                    etiqueta="Visitantes únicos (hoy)"
                    valor={metricas.visitantesHoy}
                    icono={<TrendingUp size={18} />}
                    tono="acento"
                />
                <SeccionDatos
                    etiqueta="Visitas totales (7 días)"
                    valor={metricas.visitasTotales}
                    icono={<Monitor size={18} />}
                    tono="neutral"
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Sesiones activas globales */}
                <Tarjeta padding="none">
                    <div className="p-4 border-b border-stone-200 flex items-center gap-2">
                        <Users size={16} className="shrink-0 text-stone-400" />
                        <h3 className="text-sm font-bold text-stone-700 flex-1">
                            Quién está usando Vallis ahora (global)
                        </h3>
                    </div>
                    <div className="divide-y divide-stone-100">
                        {sesionesActivas.length > 0 ? (
                            sesionesActivas.map((s) => (
                                <FilaDato
                                    key={s.user_id}
                                    etiqueta={s.nombre_usuario}
                                    valor={tiempoRelativo(s.ultimo_latido)}
                                    subetiqueta={s.ruta}
                                    icono={
                                        <div className="flex items-center gap-1">
                                            <MapPin size={12} />
                                            {s.nombre_local && (
                                                <span className="text-xs text-stone-400 truncate max-w-[140px]">
                                                    {s.nombre_local}
                                                </span>
                                            )}
                                        </div>
                                    }
                                    tono="neutral"
                                />
                            ))
                        ) : (
                            <div className="p-4 text-center text-xs text-stone-400">
                                Nadie conectado en este momento
                            </div>
                        )}
                    </div>
                </Tarjeta>

                {/* Gráfico de visitas globales */}
                <Tarjeta padding="none">
                    <div className="p-4 border-b border-stone-200 flex items-center gap-2">
                        <Activity size={16} className="shrink-0 text-stone-400" />
                        <h3 className="text-sm font-bold text-stone-700 flex-1">
                            Visitas por día (últimos 7 días, todos los locales)
                        </h3>
                    </div>
                    <div className="p-4 h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={visitasPorDia}>
                                <CartesianGrid strokeDasharray="3 3" className="stroke-stone-100" />
                                <XAxis dataKey="dia" tick={{ fontSize: 11, fill: '#9ca3af' }} />
                                <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} />
                                <Tooltip
                                    formatter={(value) => `${value} visitas`}
                                    labelFormatter={(day) => day}
                                    contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb' }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="visitas"
                                    stroke="#7f22fe"
                                    strokeWidth={2}
                                    dot={{ fill: '#7f22fe', strokeWidth: 2 }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="visitantes"
                                    stroke="#10b981"
                                    strokeWidth={2}
                                    strokeDasharray="4 4"
                                    dot={{ fill: '#10b981', strokeWidth: 2 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                        <div className="mt-2 flex gap-4 text-xs text-stone-500">
                            <span className="flex items-center gap-1">
                                <span className="w-3 h-3 rounded-full bg-violet-600" /> Visitas
                            </span>
                            <span className="flex items-center gap-1">
                                <span className="w-3 h-3 rounded-full bg-green-500" /> Visitantes únicos
                            </span>
                        </div>
                    </div>
                </Tarjeta>

                {/* Resumen global */}
                <Tarjeta padding="none">
                    <div className="p-4 border-b border-stone-200 flex items-center gap-2">
                        <Monitor size={16} className="shrink-0 text-stone-400" />
                        <h3 className="text-sm font-bold text-stone-700 flex-1">Resumen de uso global</h3>
                    </div>
                    <div className="divide-y divide-stone-100">
                        <FilaDato
                            etiqueta="Visitantes únicos (7 días)"
                            valor={metricas.visitantesUnicos}
                            subetiqueta="Dispositivos distintos que entraron a Vallis"
                            icono={<Users size={14} />}
                            tono="neutral"
                        />
                        <FilaDato
                            etiqueta="Visitas (hoy)"
                            valor={metricas.visitasHoy}
                            subetiqueta="Veces que se cargó la app hoy"
                            icono={<Monitor size={14} />}
                            tono="neutral"
                        />
                        <FilaDato
                            etiqueta="Tiempo de sesión hoy"
                            valor={formatearTiempo(tiempoTotalMinutos)}
                            subetiqueta="Tiempo acumulado estimado de todas las sesiones activas hoy"
                            icono={<Clock size={14} />}
                            tono="acento"
                        />
                        <FilaDato
                            etiqueta="Estado del tracking"
                            valor={trackingActivo ? 'Activo' : 'Inactivo'}
                            subetiqueta="Latidos cada 30 s desde los clientes"
                            icono={<Activity size={14} className={trackingActivo ? 'text-green-500 animate-pulse' : 'text-stone-400'} />}
                            tono={trackingActivo ? 'exito' : 'alerta'}
                        />
                    </div>
                </Tarjeta>
            </div>
        </div>
    );
}
