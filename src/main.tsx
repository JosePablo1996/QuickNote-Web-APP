// src/main.tsx
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthProvider';
import { NoteProvider } from './contexts/NoteContext';
import './styles/globals.css';
import './index.css';

// Crear cliente de React Query con configuración optimizada
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 minutos
      gcTime: 10 * 60 * 1000, // 10 minutos
    },
  },
});

// Definir interfaces para Service Worker con tipos correctos
interface ServiceWorkerWithSync extends ServiceWorkerRegistration {
  sync?: {
    register(tag: string): Promise<void>;
  };
  periodicSync?: {
    register(tag: string, options: { minInterval: number }): Promise<void>;
  };
}

interface ExtendedNavigator extends Navigator {
  serviceWorker: ServiceWorkerContainer;
  standalone?: boolean;
}

const isLocalhostHost = (hostname: string): boolean =>
  hostname === 'localhost' ||
  hostname === '127.0.0.1' ||
  hostname.startsWith('192.168.') ||
  hostname.startsWith('10.') ||
  hostname.endsWith('.local');

/**
 * Verificar si el Service Worker debe registrarse.
 * Por defecto NO se registra en localhost/desarrollo para evitar doble refresh o caché stale.
 */
const shouldRegisterServiceWorker = (): boolean => {
  if (typeof window === 'undefined') return false;

  const isLocal = isLocalhostHost(window.location.hostname);
  const isSWDisabled =
    sessionStorage.getItem('sw_disabled') === 'true' ||
    localStorage.getItem('sw_disabled_production') === 'true';
  const isForced = localStorage.getItem('register_sw') === 'true';

  if (isSWDisabled) {
    console.log('🔧 Service Worker deshabilitado por flag de limpieza');
    return false;
  }

  if (isLocal && !isForced) {
    console.log('🔧 Service Worker omitido en desarrollo/localhost');
    return false;
  }

  return import.meta.env.PROD || isForced;
};

/**
 * Desregistra cualquier Service Worker previo en desarrollo para limpiar estados viejos
 */
const unregisterDevServiceWorkers = async (): Promise<void> => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((reg) => reg.unregister()));
    if (registrations.length > 0) {
      console.log(`🧹 Desregistrados ${registrations.length} Service Worker(s) en desarrollo`);
    }
  } catch (error) {
    console.warn('⚠️ No se pudieron desregistrar Service Workers en desarrollo:', error);
  }
};

/**
 * Registrar Service Worker para PWA y modo offline
 */
const registerServiceWorker = async (): Promise<void> => {
  if (!('serviceWorker' in navigator)) {
    console.log('⚠️ Service Worker no soportado en este navegador');
    return;
  }

  if (!shouldRegisterServiceWorker()) {
    if (typeof window !== 'undefined' && isLocalhostHost(window.location.hostname)) {
      await unregisterDevServiceWorkers();
    }
    return;
  }

  try {
    const registration = (await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    })) as ServiceWorkerWithSync;

    console.log('✅ Service Worker registrado exitosamente:', registration.scope);

    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      console.log('🔄 Nueva versión del Service Worker encontrada');

      if (newWorker) {
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            console.log('📦 Nueva versión disponible. Recarga la página para actualizar.');

            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification('QuickNote Actualizado', {
                body: 'Hay una nueva versión disponible. Recarga la página para obtener las últimas mejoras.',
                icon: '/favicon.ico',
              });
            }
          }
        });
      }
    });

    await registration.update();
  } catch (error) {
    console.error('❌ Error registrando Service Worker:', error);
  }
};

/**
 * Configurar sincronización periódica en segundo plano
 */
const setupBackgroundSync = async (): Promise<void> => {
  if (!('serviceWorker' in navigator) || !shouldRegisterServiceWorker()) {
    return;
  }

  try {
    const registration = (await navigator.serviceWorker.ready) as ServiceWorkerWithSync;

    if ('periodicSync' in registration && registration.periodicSync) {
      if ('permissions' in navigator) {
        const status = await navigator.permissions.query({
          name: 'periodic-background-sync' as PermissionName,
        });

        if (status.state === 'granted') {
          await registration.periodicSync.register('sync-notes', {
            minInterval: 24 * 60 * 60 * 1000,
          });
          console.log('✅ Periodic background sync registrado');
        }
      }
    }

    if ('sync' in registration && registration.sync) {
      await registration.sync.register('sync-notes-queue');
      console.log('✅ One-time background sync registrado');
    }
  } catch (error) {
    console.warn('⚠️ Error configurando background sync:', error);
  }
};

/**
 * Solicitar permisos de notificación (opcional)
 */
const requestNotificationPermission = async (): Promise<void> => {
  if (!('Notification' in window)) {
    return;
  }

  if (Notification.permission === 'default') {
    const handleUserInteraction = async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          console.log('✅ Permiso de notificaciones concedido');
        }
      } catch (error) {
        console.warn('Error solicitando permiso de notificaciones:', error);
      } finally {
        document.removeEventListener('click', handleUserInteraction);
        document.removeEventListener('keydown', handleUserInteraction);
      }
    };

    document.addEventListener('click', handleUserInteraction, { once: true });
    document.addEventListener('keydown', handleUserInteraction, { once: true });
  }
};

/**
 * Limpiar datos corruptos o huérfanos de storage
 */
const cleanupCorruptedData = (): void => {
  try {
    const token =
      localStorage.getItem('auth_token') ||
      localStorage.getItem('token') ||
      localStorage.getItem('access_token');
    const user = localStorage.getItem('user');

    if (token && !user) {
      console.log('🧹 Limpiando token huérfano');
      localStorage.removeItem('auth_token');
      localStorage.removeItem('token');
      localStorage.removeItem('access_token');
    }

    if (user && !token) {
      console.log('🧹 Limpiando usuario huérfano');
      localStorage.removeItem('user');
    }

    const sessionKeys = [
      'temp_2fa_token',
      'login_in_progress',
      'temp_user_email',
      'temp_user_name',
      'temp_user_avatar',
      '2fa_user_data',
    ];

    for (const key of sessionKeys) {
      const value = sessionStorage.getItem(key);
      if (value) {
        try {
          const parsed = JSON.parse(value);
          if (parsed && parsed.timestamp) {
            const age = Date.now() - parsed.timestamp;
            if (age > 3600000) {
              sessionStorage.removeItem(key);
              console.log(`🧹 Limpiado dato de sesión expirado: ${key}`);
            }
          }
        } catch {
          // Mantener si no es JSON
        }
      }
    }
  } catch (error) {
    console.warn('Error limpiando datos corruptos:', error);
  }
};

// Limpiar datos corruptos antes de renderizar
cleanupCorruptedData();

// Renderizar la aplicación
const root = ReactDOM.createRoot(document.getElementById('root')!);

root.render(
  <BrowserRouter
    future={{
      v7_startTransition: true,
      v7_relativeSplatPath: true,
    }}
  >
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <NoteProvider>
            <App />
          </NoteProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </BrowserRouter>
);

// ============================================
// INICIALIZAR SERVICE WORKER Y FUNCIONALIDADES OFFLINE
// ============================================

if (typeof window !== 'undefined') {
  window.addEventListener('load', async () => {
    console.log('🚀 QuickNote - Inicializando funcionalidades offline');

    await registerServiceWorker();

    if (shouldRegisterServiceWorker()) {
      await setupBackgroundSync();
    }

    requestNotificationPermission();
  });
}

// ============================================
// MANEJO DE ACTUALIZACIONES DEL SERVICE WORKER
// ============================================

interface ServiceWorkerMessage {
  type: string;
  urls?: string[];
  timestamp?: number;
}

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && shouldRegisterServiceWorker()) {
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent<ServiceWorkerMessage>) => {
    console.log('📨 Mensaje del Service Worker:', event.data);

    if (event.data.type === 'CACHE_UPDATED') {
      const toast = document.createElement('div');
      toast.textContent = '📦 QuickNote se ha actualizado en segundo plano';
      toast.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: #10B981;
        color: white;
        padding: 12px 20px;
        border-radius: 12px;
        font-size: 14px;
        z-index: 10000;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        animation: slideIn 0.3s ease;
      `;
      document.body.appendChild(toast);

      setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
      }, 3000);
    }
  });

  let hasReloadedForSW = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hasReloadedForSW) return;
    hasReloadedForSW = true;
    console.log('🔄 Service Worker actualizado, recargando página...');
    window.location.reload();
  });
}

// ============================================
// MANEJO DE CONEXIÓN/DESCONEXIÓN
// ============================================

if (typeof window !== 'undefined') {
  let offlineToast: HTMLDivElement | null = null;

  const showOfflineNotification = (): void => {
    if (offlineToast) return;

    offlineToast = document.createElement('div');
    offlineToast.textContent = '📡 Sin conexión a internet - Modo offline activado';
    offlineToast.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: #EF4444;
      color: white;
      padding: 10px 20px;
      border-radius: 12px;
      font-size: 14px;
      z-index: 10000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      animation: slideDown 0.3s ease;
    `;
    document.body.appendChild(offlineToast);

    setTimeout(() => {
      if (offlineToast) {
        offlineToast.style.opacity = '0';
        setTimeout(() => {
          if (offlineToast) {
            offlineToast.remove();
            offlineToast = null;
          }
        }, 300);
      }
    }, 4000);
  };

  const hideOfflineNotification = (): void => {
    if (offlineToast) {
      offlineToast.remove();
      offlineToast = null;
    }
  };

  const showOnlineNotification = (): void => {
    const onlineToast = document.createElement('div');
    onlineToast.textContent = '✅ Conexión recuperada - Sincronizando datos...';
    onlineToast.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: #10B981;
      color: white;
      padding: 10px 20px;
      border-radius: 12px;
      font-size: 14px;
      z-index: 10000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      animation: slideDown 0.3s ease;
    `;
    document.body.appendChild(onlineToast);

    setTimeout(() => {
      onlineToast.style.opacity = '0';
      setTimeout(() => onlineToast.remove(), 300);
    }, 3000);
  };

  window.addEventListener('offline', showOfflineNotification);
  window.addEventListener('online', () => {
    hideOfflineNotification();
    showOnlineNotification();
  });
}

// ============================================
// AGREGAR ESTILOS DE ANIMACIÓN
// ============================================

if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideDown {
      from {
        opacity: 0;
        transform: translateX(-50%) translateY(-20px);
      }
      to {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    }

    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateX(20px);
      }
      to {
        opacity: 1;
        transform: translateX(0);
      }
    }
  `;
  document.head.appendChild(style);
}

// ============================================
// DETECTAR SI LA APP SE EJECUTA COMO PWA INSTALADA
// ============================================

if (typeof window !== 'undefined') {
  const isStandalone =
    (window.navigator as ExtendedNavigator).standalone ||
    window.matchMedia('(display-mode: standalone)').matches;

  if (isStandalone) {
    console.log('📱 QuickNote ejecutándose como PWA instalada');
    document.body.classList.add('pwa-mode');
  }
}