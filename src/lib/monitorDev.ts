/**
 * Panel de desarrollador: Monitoreo.
 *
 * Qué locales pueden ver la sección Monitoreo se define en la variable de entorno
 * `VITE_DEV_MONITOR_LOCALS` (IDs o nombres separados por coma). Ejemplo en .env:
 *
 *   VITE_DEV_MONITOR_LOCALS=CafeEjemplo,MiOtroLocalDev
 *
 * Si la variable no está definida o está vacía, ningún local lo ve.
 */

export function puedeVerMonitoreo(nombreLocal?: string, idLocal?: string): boolean {
    const raw = import.meta.env.VITE_DEV_MONITOR_LOCALS;
    if (!raw) return false;

    const permitidos = raw
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean);

    if (permitidos.length === 0) return false;

    if (nombreLocal && permitidos.includes(nombreLocal)) return true;
    if (idLocal && permitidos.includes(idLocal)) return true;

    return false;
}
