// src/contexts/components/layout/RightMenu.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../../../hooks/useTheme';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { useNotes } from '../../../hooks/useNotes';
import LoadingSpinner from '../ui/LoadingSpinner';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RefreshCw,
  Upload,
  LogOut,
  X,
  Download,
  Share2,
  Printer,
  Eye,
  Clock,
  Sparkles,
  Cloud,
  Wifi,
  WifiOff,
  Maximize2,
  Minimize2,
  Folder,
  Mail,
  MessageCircle,
  Twitter,
  Facebook,
  Instagram,
  Copy,
  ExternalLink,
  HelpCircle,
  Users,
  Bell,
  ChevronUp,
  ChevronDown,
  Moon,
  Sun,
  Shield,
  Settings,
} from 'lucide-react';

interface RightMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onSync?: () => void;
  onImport?: () => void;
}

type ColorKey =
  | 'blue'
  | 'purple'
  | 'green'
  | 'emerald'
  | 'teal'
  | 'cyan'
  | 'amber'
  | 'indigo'
  | 'pink'
  | 'red'
  | 'gray';

interface MenuItem {
  icon: React.ReactNode;
  label: string;
  description?: string;
  onClick: () => void;
  color: ColorKey;
  toggleState?: boolean;
  badge?: React.ReactNode;
}

interface MenuSection {
  title: string;
  icon: React.ReactNode;
  items: MenuItem[];
}

const COLOR_STYLES: Record<
  ColorKey,
  { iconBg: string; iconText: string; badgeBg: string; badgeText: string; switchOn: string }
> = {
  blue: {
    iconBg: 'bg-blue-500/15',
    iconText: 'text-blue-400',
    badgeBg: 'bg-blue-500/15',
    badgeText: 'text-blue-300',
    switchOn: 'bg-blue-500',
  },
  purple: {
    iconBg: 'bg-purple-500/15',
    iconText: 'text-purple-400',
    badgeBg: 'bg-purple-500/15',
    badgeText: 'text-purple-300',
    switchOn: 'bg-purple-500',
  },
  green: {
    iconBg: 'bg-green-500/15',
    iconText: 'text-green-400',
    badgeBg: 'bg-green-500/15',
    badgeText: 'text-green-300',
    switchOn: 'bg-green-500',
  },
  emerald: {
    iconBg: 'bg-emerald-500/15',
    iconText: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/15',
    badgeText: 'text-emerald-300',
    switchOn: 'bg-emerald-500',
  },
  teal: {
    iconBg: 'bg-teal-500/15',
    iconText: 'text-teal-400',
    badgeBg: 'bg-teal-500/15',
    badgeText: 'text-teal-300',
    switchOn: 'bg-teal-500',
  },
  cyan: {
    iconBg: 'bg-cyan-500/15',
    iconText: 'text-cyan-400',
    badgeBg: 'bg-cyan-500/15',
    badgeText: 'text-cyan-300',
    switchOn: 'bg-cyan-500',
  },
  amber: {
    iconBg: 'bg-amber-500/15',
    iconText: 'text-amber-400',
    badgeBg: 'bg-amber-500/15',
    badgeText: 'text-amber-300',
    switchOn: 'bg-amber-500',
  },
  indigo: {
    iconBg: 'bg-indigo-500/15',
    iconText: 'text-indigo-400',
    badgeBg: 'bg-indigo-500/15',
    badgeText: 'text-indigo-300',
    switchOn: 'bg-indigo-500',
  },
  pink: {
    iconBg: 'bg-pink-500/15',
    iconText: 'text-pink-400',
    badgeBg: 'bg-pink-500/15',
    badgeText: 'text-pink-300',
    switchOn: 'bg-pink-500',
  },
  red: {
    iconBg: 'bg-red-500/15',
    iconText: 'text-red-400',
    badgeBg: 'bg-red-500/15',
    badgeText: 'text-red-300',
    switchOn: 'bg-red-500',
  },
  gray: {
    iconBg: 'bg-slate-500/20',
    iconText: 'text-slate-300',
    badgeBg: 'bg-slate-500/20',
    badgeText: 'text-slate-300',
    switchOn: 'bg-slate-500',
  },
};

const RightMenu: React.FC<RightMenuProps> = ({
  isOpen,
  onClose,
  onSync,
  onImport,
}) => {
  const navigate = useNavigate();
  const { isDarkMode, toggleTheme } = useTheme();
  const { logout } = useAuth();
  const { success, error: showError, info } = useToast();
  const { notes, syncNotes } = useNotes();

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [compactMode, setCompactMode] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const isMobile = windowWidth < 640;
  const isTablet = windowWidth >= 640 && windowWidth < 1024;
  const activeNotesCount = useMemo(
    () => notes.filter((n) => !n.deleted_at).length,
    [notes]
  );

  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  const handleConfirmLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      setShowLogoutModal(false);
      onClose();
      await logout();
      success('Sesión cerrada correctamente');
      if (window.location.pathname !== '/login') {
        navigate('/login', { replace: true });
      }
    } catch {
      showError('Error al cerrar sesión');
      setIsLoggingOut(false);
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        success('Modo pantalla completa activado');
      } else {
        await document.exitFullscreen();
        info('Modo normal restaurado');
      }
    } catch {
      showError('No se pudo cambiar el modo de pantalla completa');
    }
  };

  const handleSync = async () => {
    if (onSync) {
      onSync();
      return;
    }
    setSyncStatus('syncing');
    try {
      await syncNotes();
      setSyncStatus('success');
      success('Notas sincronizadas correctamente');
      setTimeout(() => setSyncStatus('idle'), 2000);
    } catch {
      setSyncStatus('error');
      showError('Error al sincronizar');
      setTimeout(() => setSyncStatus('idle'), 2000);
    }
  };

  const handleImport = () => {
    if (onImport) {
      onImport();
    } else {
      info('Función de importación próximamente');
    }
  };

  const handleExport = () => {
    const payload = JSON.stringify(notes, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quicknote-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    success('Notas exportadas en JSON');
  };

  const handlePrint = () => {
    window.print();
    success('Preparando vista de impresión');
  };

  const handleShare = async (method: string) => {
    setShowShareMenu(false);
    const shareUrl = window.location.origin;
    const shareText = 'Mira mis notas en QuickNote';

    if (method === 'copy') {
      try {
        await navigator.clipboard.writeText(shareUrl);
        success('Enlace copiado al portapapeles');
      } catch {
        info('Copia el enlace desde la barra de direcciones');
      }
      return;
    }
    if (method === 'email') {
      window.location.href = `mailto:?subject=QuickNote&body=${encodeURIComponent(shareText)}`;
      return;
    }
    if (method === 'whatsapp') {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }
    if (method === 'twitter') {
      window.open(
        `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }
    if (method === 'facebook') {
      window.open(
        `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }
    info('Función de compartir próximamente');
  };

  const menuSections: MenuSection[] = [
    {
      title: 'Sincronización y estado',
      icon: <RefreshCw className="w-3.5 h-3.5" />,
      items: [
        {
          icon:
            syncStatus === 'syncing' ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : syncStatus === 'success' ? (
              <Sparkles className="w-4 h-4" />
            ) : syncStatus === 'error' ? (
              <WifiOff className="w-4 h-4" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            ),
          label:
            syncStatus === 'syncing'
              ? 'Sincronizando...'
              : syncStatus === 'success'
              ? 'Sincronizado'
              : syncStatus === 'error'
              ? 'Error al sincronizar'
              : 'Sincronizar ahora',
          description: `${activeNotesCount} activas · ${notes.length} en total`,
          onClick: handleSync,
          color: syncStatus === 'error' ? 'red' : 'cyan',
          badge:
            syncStatus === 'syncing' ? (
              <LoadingSpinner size="sm" />
            ) : syncStatus === 'success' ? (
              '✓'
            ) : undefined,
        },
        {
          icon: autoSync ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />,
          label: 'Sincronización automática',
          description: autoSync ? 'Activada en segundo plano' : 'Desactivada',
          onClick: () => {
            setAutoSync((prev) => {
              const next = !prev;
              success(next ? 'Sincronización automática activada' : 'Sincronización automática desactivada');
              return next;
            });
          },
          color: autoSync ? 'emerald' : 'gray',
          toggleState: autoSync,
        },
      ],
    },
    {
      title: 'Vista y preferencias',
      icon: <Eye className="w-3.5 h-3.5" />,
      items: [
        {
          icon: isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />,
          label: isDarkMode ? 'Modo oscuro' : 'Modo claro',
          description: isDarkMode ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro',
          onClick: toggleTheme,
          color: 'purple',
          toggleState: isDarkMode,
        },
        {
          icon: compactMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />,
          label: 'Modo compacto',
          description: compactMode ? 'Vista densa activa' : 'Espaciado estándar',
          onClick: () => {
            setCompactMode((prev) => {
              const next = !prev;
              info(next ? 'Modo compacto activado' : 'Modo normal restaurado');
              return next;
            });
          },
          color: 'blue',
          toggleState: compactMode,
        },
        {
          icon: isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />,
          label: isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa',
          description: isFullscreen ? 'Restaurar ventana' : 'Expandir área de trabajo',
          onClick: handleToggleFullscreen,
          color: 'green',
        },
        {
          icon: <Bell className="w-4 h-4" />,
          label: 'Alertas y avisos',
          description: showNotifications ? 'Notificaciones activas' : 'Silenciadas',
          onClick: () => {
            setShowNotifications((prev) => {
              const next = !prev;
              info(next ? 'Notificaciones activadas' : 'Notificaciones silenciadas');
              return next;
            });
          },
          color: showNotifications ? 'amber' : 'gray',
          toggleState: showNotifications,
        },
      ],
    },
    {
      title: 'Archivo y compartir',
      icon: <Folder className="w-3.5 h-3.5" />,
      items: [
        {
          icon: <Upload className="w-4 h-4" />,
          label: 'Importar notas',
          description: 'Cargar archivo externo',
          onClick: handleImport,
          color: 'green',
        },
        {
          icon: <Download className="w-4 h-4" />,
          label: 'Exportar notas',
          description: 'Descargar respaldo JSON',
          onClick: handleExport,
          color: 'blue',
        },
        {
          icon: <Printer className="w-4 h-4" />,
          label: 'Imprimir',
          description: 'Enviar vista a impresora',
          onClick: handlePrint,
          color: 'indigo',
        },
        {
          icon: <Share2 className="w-4 h-4" />,
          label: 'Compartir',
          description: 'Copiar enlace o enviar',
          onClick: () => setShowShareMenu((prev) => !prev),
          color: 'teal',
          badge: showShareMenu ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />,
        },
      ],
    },
    {
      title: 'Cuenta y soporte',
      icon: <HelpCircle className="w-3.5 h-3.5" />,
      items: [
        {
          icon: <Shield className="w-4 h-4" />,
          label: 'Centro de seguridad',
          description: 'Sesiones, 2FA y accesos',
          onClick: () => goTo('/security'),
          color: 'emerald',
        },
        {
          icon: <Settings className="w-4 h-4" />,
          label: 'Configuración',
          description: 'Perfil y preferencias',
          onClick: () => goTo('/settings'),
          color: 'gray',
        },
        {
          icon: <HelpCircle className="w-4 h-4" />,
          label: 'Centro de ayuda',
          description: 'Guías y soporte',
          onClick: () => goTo('/help'),
          color: 'blue',
        },
        {
          icon: <Users className="w-4 h-4" />,
          label: 'Desarrollador',
          description: 'Información técnica',
          onClick: () => goTo('/developer'),
          color: 'purple',
        },
        {
          icon: <Clock className="w-4 h-4" />,
          label: 'Cambios recientes',
          description: 'Novedades de QuickNote',
          onClick: () => goTo('/changelog'),
          color: 'amber',
        },
      ],
    },
  ];

  const shareItems: {
    icon: React.ReactNode;
    label: string;
    onClick: () => void;
    color: ColorKey;
  }[] = [
    { icon: <Copy className="w-4 h-4" />, label: 'Copiar', onClick: () => handleShare('copy'), color: 'blue' },
    { icon: <Mail className="w-4 h-4" />, label: 'Email', onClick: () => handleShare('email'), color: 'green' },
    { icon: <MessageCircle className="w-4 h-4" />, label: 'WhatsApp', onClick: () => handleShare('whatsapp'), color: 'emerald' },
    { icon: <Twitter className="w-4 h-4" />, label: 'X / Twitter', onClick: () => handleShare('twitter'), color: 'cyan' },
    { icon: <Facebook className="w-4 h-4" />, label: 'Facebook', onClick: () => handleShare('facebook'), color: 'indigo' },
    { icon: <Instagram className="w-4 h-4" />, label: 'Instagram', onClick: () => handleShare('instagram'), color: 'pink' },
    { icon: <ExternalLink className="w-4 h-4" />, label: 'Más', onClick: () => handleShare('more'), color: 'gray' },
  ];

  const menuWidth = isMobile ? 'w-[86vw] max-w-[310px]' : isTablet ? 'w-80' : 'w-96';

  if (!isOpen) return null;

  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-40 bg-black/45"
        onClick={onClose}
      />

      <motion.aside
        initial={{ x: 380 }}
        animate={{ x: 0 }}
        exit={{ x: 380 }}
        transition={{ type: 'spring', damping: 30, stiffness: 320 }}
        className={`
          fixed top-0 right-0 h-full ${menuWidth} z-50 flex flex-col
          ${
            isDarkMode
              ? 'bg-[#121216] border-l border-white/15 text-white'
              : 'bg-white border-l border-gray-200 text-gray-900'
          }
          shadow-2xl rounded-l-2xl
        `}
      >
        <div className="p-3 shrink-0">
          <div className="relative rounded-2xl overflow-hidden p-4 bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 shadow-lg">
            <button
              type="button"
              onClick={onClose}
              className="absolute top-2.5 left-2.5 p-1.5 bg-white/15 hover:bg-white/25 rounded-lg transition-colors border border-white/25"
              aria-label="Cerrar menú"
              title="Cerrar menú"
            >
              <X className="w-4 h-4 text-white" />
            </button>

            <div className="text-center pt-1">
              <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">
                Opciones rápidas
              </h2>
              <span className="inline-block mt-1.5 px-3 py-0.5 text-[11px] font-semibold text-white bg-white/20 rounded-full border border-white/30">
                Personaliza tu espacio
              </span>
            </div>
          </div>
        </div>

        <div className="px-3 pb-2 shrink-0">
          <div
            className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border ${
              isDarkMode
                ? 'bg-white/[0.03] border-white/10'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400">
                <Cloud className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold leading-none">Estado</p>
                <p
                  className={`text-[11px] mt-1 ${
                    isDarkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {isOnline ? 'Conectado' : 'Sin conexión'}
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-blue-500/15 text-blue-400">
              {notes.length} notas
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-4">
          {menuSections.map((section) => (
            <div key={section.title} className="space-y-1.5">
              <div className="flex items-center gap-2 px-1.5">
                <span className="w-1 h-3.5 rounded-full bg-gradient-to-b from-blue-400 to-purple-500" />
                <span
                  className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${
                    isDarkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {section.icon}
                  {section.title}
                </span>
              </div>

              <div className="space-y-1">
                {section.items.map((item) => {
                  const style = COLOR_STYLES[item.color];
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-left ${
                        isDarkMode ? 'hover:bg-white/10' : 'hover:bg-slate-100'
                      }`}
                    >
                      <div className={`p-2 rounded-xl shrink-0 ${style.iconBg} ${style.iconText}`}>
                        {item.icon}
                      </div>

                      <div className="flex-1 min-w-0">
                        <span
                          className={`block text-sm font-medium truncate ${
                            isDarkMode ? 'text-slate-100' : 'text-slate-800'
                          }`}
                        >
                          {item.label}
                        </span>
                        {item.description && (
                          <span
                            className={`block text-[11px] truncate ${
                              isDarkMode ? 'text-slate-400' : 'text-slate-500'
                            }`}
                          >
                            {item.description}
                          </span>
                        )}
                      </div>

                      {item.badge !== undefined && (
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold shrink-0 ${style.badgeBg} ${style.badgeText}`}
                        >
                          {item.badge}
                        </span>
                      )}

                      {typeof item.toggleState === 'boolean' && (
                        <span
                          className={`w-9 h-5 rounded-full relative transition-colors shrink-0 ${
                            item.toggleState
                              ? style.switchOn
                              : isDarkMode
                              ? 'bg-slate-700'
                              : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                              item.toggleState ? 'translate-x-4' : 'translate-x-0.5'
                            }`}
                          />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {section.title === 'Archivo y compartir' && showShareMenu && (
                <div
                  className={`p-2.5 rounded-xl border mt-1.5 ${
                    isDarkMode
                      ? 'bg-white/[0.03] border-white/10'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <p
                    className={`text-[10px] font-semibold mb-2 px-1 ${
                      isDarkMode ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    Compartir mediante:
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {shareItems.slice(0, isMobile ? 4 : 7).map((share) => {
                      const shareStyle = COLOR_STYLES[share.color];
                      return (
                        <button
                          key={share.label}
                          type="button"
                          onClick={share.onClick}
                          className={`p-2 rounded-lg flex flex-col items-center gap-1 transition-colors ${
                            isDarkMode ? 'hover:bg-white/10' : 'hover:bg-slate-200/70'
                          }`}
                          title={share.label}
                        >
                          <span className={`p-1.5 rounded-full ${shareStyle.iconBg} ${shareStyle.iconText}`}>
                            {share.icon}
                          </span>
                          <span className="text-[10px] truncate w-full text-center">
                            {share.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div
          className={`p-3 border-t shrink-0 ${
            isDarkMode ? 'border-white/15' : 'border-gray-200'
          }`}
        >
          <button
            type="button"
            onClick={() => setShowLogoutModal(true)}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-red-300 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </motion.aside>

      <AnimatePresence>
        {showLogoutModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          >
            <div
              className="absolute inset-0 bg-black/65 backdrop-blur-sm"
              onClick={() => !isLoggingOut && setShowLogoutModal(false)}
            />

            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 16 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`relative w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl border ${
                isDarkMode ? 'bg-[#141418] border-white/15' : 'bg-white border-gray-200'
              }`}
            >
              <div className="bg-gradient-to-r from-red-500 to-red-600 px-5 py-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <LogOut className="w-5 h-5" />
                  Cerrar sesión
                </h3>
              </div>

              <div className="p-5 text-center">
                <div className="flex justify-center mb-3">
                  <div className="p-3 bg-red-500/15 rounded-full text-red-400">
                    <LogOut className="w-7 h-7" />
                  </div>
                </div>
                <p className="text-base font-semibold mb-1">¿Cerrar sesión?</p>
                <p
                  className={`text-xs mb-5 ${
                    isDarkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Podrás volver a iniciar sesión cuando quieras
                </p>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowLogoutModal(false)}
                    disabled={isLoggingOut}
                    className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 ${
                      isDarkMode
                        ? 'bg-white/10 hover:bg-white/15 text-slate-200 border border-white/15'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmLogout}
                    disabled={isLoggingOut}
                    className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isLoggingOut ? (
                      <>
                        <LoadingSpinner size="sm" />
                        <span>Cerrando...</span>
                      </>
                    ) : (
                      <>
                        <LogOut className="w-4 h-4" />
                        <span>Salir</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default RightMenu;