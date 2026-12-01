import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useTracking } from '../hooks/useMonitoreo';
import { useAuth } from './AuthContext';

const MonitoreoContext = createContext<{ activo: boolean } | undefined>(undefined);

export const MonitoreoProvider = ({ children }: { children: ReactNode }) => {
    const { user } = useAuth();
    const { visitorId } = useTracking(); // corre para todos los usuarios autenticados

    useEffect(() => {
        console.log('[Monitoreo] Tracking activo para usuario:', user?.id, 'visitor:', visitorId);
    }, [user?.id, visitorId]);

    return (
        <MonitoreoContext.Provider value={{ activo: !!user }}>
            {children}
        </MonitoreoContext.Provider>
    );
};

export const useMonitoreoContext = () => {
    const context = useContext(MonitoreoContext);
    if (!context) throw new Error('useMonitoreoContext debe usarse dentro de MonitoreoProvider');
    return context;
};
