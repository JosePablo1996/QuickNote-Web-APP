// LeftMenu.tsx
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '../../../hooks/useTheme';
import { useNotes } from '../../../hooks/useNotes';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { getTagStatsFromNotes } from '../../../utils/tagUtils';
import LoadingSpinner from '../ui/LoadingSpinner';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Star,
  Archive,
  Trash2,
  Tag,
  Calendar,
  Settings,
  HelpCircle,
  LogOut,
  ChevronRight,
  X,
  Shield,
  Download,
  BadgeCheck,
  Crown,
  ShieldCheck,
} from 'lucide-react';

interface LeftMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

interface MenuItem {
  label: string;
  icon: React.ReactNode;
  path: string;
  color: string;
  badge?: number | string | React.ReactNode;
}

interface MenuSection {
  title: string;
  hidden?: boolean;
  items: MenuItem[];
}

interface PopularTag {
  name: string;
  count: number;
  color: string;
}

type MetadataBag = {
  role?: string;
  is_admin?: boolean;
  isAdmin?: boolean;
};

type AuthUserWithMeta = {
  name?: string;
  email?: string;
  avatar?: string;
  role?: string;
  is_admin?: boolean;
  isAdmin?: boolean;
  email_verified?: boolean;
  is_verified?: boolean;
  verified?: boolean;
  app_metadata?: MetadataBag;
  user_metadata?: MetadataBag;
};

const ADMIN_ROLES = new Set(['admin', 'administrator', 'superadmin', 'owner']);

const LeftMenu: React.FC<LeftMenuProps> = ({ isOpen, onClose, onNavigate }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDarkMode } = useTheme();
  const { notes } = useNotes();
  const { user, logout } = useAuth();
  const { success, error: showError } = useToast();
  const [popularTags, setPopularTags] = useState<PopularTag[]>([]);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  const metaUser = (user || {}) as AuthUserWithMeta;
  const userName = metaUser.name || metaUser.email?.split('@')[0] || 'Usuario';
  const userEmail = metaUser.email || '';
  const userAvatar = metaUser.avatar || '';

  const normalizedRole = (
    metaUser.role ||
    metaUser.app_metadata?.role ||
    metaUser.user_metadata?.role ||
    ''
  )
    .toLowerCase()
    .trim();

  const isAdmin = Boolean(
    metaUser.is_admin ||
      metaUser.isAdmin ||
      metaUser.app_metadata?.is_admin ||
      metaUser.app_metadata?.isAdmin ||
      metaUser.user_metadata?.is_admin ||
      metaUser.user_metadata?.isAdmin ||
      ADMIN_ROLES.has(normalizedRole)
  );

  const isVerified = Boolean(
    metaUser.email_verified ??
      metaUser.is_verified ??
      metaUser.verified ??
      Boolean(userEmail)
  );

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobile = windowWidth < 640;
  const isTablet = windowWidth >= 640 && windowWidth < 768;

  const prevNotesLengthRef = useRef(notes.length);

  useEffect(() => {
    if (prevNotesLengthRef.current !== notes.length || popularTags.length === 0) {
      prevNotesLengthRef.current = notes.length;

      try {
        const notesWithTags = notes.filter(
          (note) => note.tags && Array.isArray(note.tags) && note.tags.length > 0
        );

        if (notesWithTags.length === 0) {
          setPopularTags([]);
          return;
        }

        const tagStats = getTagStatsFromNotes(notes);
        const topTags = tagStats
          .sort((a, b) => b.count - a.count)
          .slice(0, isMobile ? 3 : 5)
          .map((stat) => ({
            name: stat.name,
            count: stat.count,
            color: stat.color,
          }));

        setPopularTags(topTags);
      } catch (error) {
        console.error('Error calculando etiquetas populares:', error);
        setPopularTags([]);
      }
    }
  }, [notes, popularTags.length, isMobile]);

  const counters = useMemo(() => {
    try {
      return {
        total: notes.filter((n) => !n.deleted_at).length,
        favorites: notes.filter((n) => n.is_favorite && !n.is_archived && !n.deleted_at).length,
        archived: notes.filter((n) => n.is_archived && !n.deleted_at).length,
        trash: notes.filter((n) => n.deleted_at).length,
        totalTags: popularTags.length,
      };
    } catch (error) {
      console.error('Error calculando contadores:', error);
      return { total: 0, favorites: 0, archived: 0, trash: 0, totalTags: 0 };
    }
  }, [notes, popularTags.length]);

  const handleLogoutClick = () => setShowLogoutModal(true);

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

  const handleCancelLogout = () => {
    if (!isLoggingOut) setShowLogoutModal(false);
  };

  const getInitials = (): string => {
    if (!userName) return 'U';
    const nameParts = userName.split(' ').filter((part) => part.length > 0);
    if (nameParts.length === 0) return 'U';
    if (nameParts.length === 1) {
      return nameParts[0].substring(0, Math.min(2, nameParts[0].length)).toUpperCase();
    }
    return (nameParts[0][0] + (nameParts[1] ? nameParts[1][0] : '')).toUpperCase();
  };

  const getAvatarColor = (): string => {
    if (!userName) return 'from-blue-500 to-purple-600';
    const gradients = [
      'from-blue-500 to-purple-600',
      'from-emerald-500 to-teal-600',
      'from-orange-500 to-red-600',
      'from-pink-500 to-rose-600',
      'from-indigo-500 to-blue-600',
      'from-cyan-500 to-blue-600',
      'from-violet-500 to-purple-600',
    ];
    const charCodeSum = userName.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
    return gradients[charCodeSum % gradients.length];
  };

  const goToProfile = () => {
    onNavigate('/profile');
    onClose();
  };

  const menuSections: MenuSection[] = [
    {
      title: 'Principal',
      items: [
        {
          label: 'Calendario',
          icon: <Calendar className="w-4 h-4" />,
          path: '/calendar',
          color: 'blue',
        },
        {
          label: isMobile ? 'Favoritos' : 'Notas favoritas',
          icon: <Star className="w-4 h-4" />,
          path: '/favorites',
          color: 'yellow',
          badge: counters.favorites > 0 ? counters.favorites : undefined,
        },
        {
          label: isMobile ? 'Archivadas' : 'Notas archivadas',
          icon: <Archive className="w-4 h-4" />,
          path: '/archived',
          color: 'teal',
          badge: counters.archived > 0 ? counters.archived : undefined,
        },
      ],
    },
    {
      title: 'Organización',
      items: [
        {
          label: isMobile ? 'Etiquetas' : 'Todas las etiquetas',
          icon: <Tag className="w-4 h-4" />,
          path: '/tags',
          color: 'purple',
          badge: counters.totalTags > 0 ? counters.totalTags : undefined,
        },
        {
          label: 'Papelera',
          icon: <Trash2 className="w-4 h-4" />,
          path: '/trash',
          color: 'red',
          badge: counters.trash > 0 ? counters.trash : undefined,
        },
      ],
    },
    {
      title: 'Etiquetas populares',
      hidden: popularTags.length === 0,
      items: popularTags.map((tag) => ({
        label: `#${tag.name}`,
        icon: <Tag className="w-4 h-4" />,
        path: `/tags/${encodeURIComponent(tag.name)}`,
        color: tag.color || 'purple',
        badge: tag.count,
      })),
    },
    {
      title: 'Cuenta y seguridad',
      items: [
        {
          label: isMobile ? 'Seguridad' : 'Centro de seguridad',
          icon: <Shield className="w-4 h-4" />,
          path: '/security',
          color: 'emerald',
        },
        {
          label: isMobile ? 'Respaldos' : 'Copias de seguridad',
          icon: <Download className="w-4 h-4" />,
          path: '/backup',
          color: 'blue',
        },
        {
          label: isMobile ? 'Ayuda' : 'Ayuda y soporte',
          icon: <HelpCircle className="w-4 h-4" />,
          path: '/help',
          color: 'indigo',
        },
        {
          label: isMobile ? 'Ajustes' : 'Configuración',
          icon: <Settings className="w-4 h-4" />,
          path: '/settings',
          color: 'gray',
        },
      ],
    },
  ];

  const getColorClasses = (color: string) => {
    const map: Record<string, { bg: string; text: string; border: string; activeBg: string }> = {
      emerald: {
        bg: 'bg-emerald-500/15',
        text: 'text-emerald-400',
        border: 'border-emerald-500/30',
        activeBg: 'bg-emerald-500/20',
      },
      green: {
        bg: 'bg-green-500/15',
        text: 'text-green-400',
        border: 'border-green-500/30',
        activeBg: 'bg-green-500/20',
      },
      yellow: {
        bg: 'bg-amber-500/15',
        text: 'text-amber-300',
        border: 'border-amber-500/30',
        activeBg: 'bg-amber-500/20',
      },
      purple: {
        bg: 'bg-purple-500/15',
        text: 'text-purple-300',
        border: 'border-purple-500/30',
        activeBg: 'bg-purple-500/20',
      },
      teal: {
        bg: 'bg-teal-500/15',
        text: 'text-teal-300',
        border: 'border-teal-500/30',
        activeBg: 'bg-teal-500/20',
      },
      red: {
        bg: 'bg-red-500/15',
        text: 'text-red-400',
        border: 'border-red-500/30',
        activeBg: 'bg-red-500/20',
      },
      blue: {
        bg: 'bg-blue-500/15',
        text: 'text-blue-400',
        border: 'border-blue-500/30',
        activeBg: 'bg-blue-500/20',
      },
      indigo: {
        bg: 'bg-indigo-500/15',
        text: 'text-indigo-300',
        border: 'border-indigo-500/30',
        activeBg: 'bg-indigo-500/20',
      },
      gray: {
        bg: 'bg-slate-500/20',
        text: 'text-slate-300',
        border: 'border-slate-500/30',
        activeBg: 'bg-slate-500/25',
      },
    };
    return map[color] || map.blue;
  };

  if (!isOpen) return null;

  const handleNavigation = (path: string) => {
    onNavigate(path);
    onClose();
  };

  const menuWidth = isMobile
    ? 'w-[85vw] max-w-[295px]'
    : isTablet
    ? 'w-80'
    : 'w-80 sm:w-[330px]';

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-40 bg-black/45"
        onClick={onClose}
        aria-label="Cerrar menú"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') onClose();
        }}
      />

      <motion.aside
        initial={{ x: -340 }}
        animate={{ x: 0 }}
        exit={{ x: -340 }}
        transition={{ type: 'spring', damping: 30, stiffness: 320 }}
        className={`
          fixed top-0 left-0 h-full ${menuWidth} z-50 flex flex-col
          ${
            isDarkMode
              ? 'bg-[#121216] border-r border-white/15 text-white'
              : 'bg-white border-r border-gray-200 text-gray-900'
          }
          shadow-2xl rounded-r-2xl opacity-100
        `}
      >
        <div className="p-3 shrink-0">
          <div className="relative rounded-2xl overflow-hidden p-3.5 sm:p-4 bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 shadow-lg">
            <button
              type="button"
              onClick={onClose}
              className="absolute top-2.5 right-2.5 p-1.5 bg-white/15 hover:bg-white/25 rounded-lg transition-colors border border-white/25"
              aria-label="Cerrar menú"
              title="Cerrar menú"
            >
              <X className="w-4 h-4 text-white" />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="relative mb-2">
                <button
                  type="button"
                  onClick={goToProfile}
                  className="focus:outline-none block"
                  aria-label="Ir a mi perfil"
                >
                  <div className="w-16 h-16 rounded-2xl border-2 border-white/70 overflow-hidden shadow-md">
                    {userAvatar ? (
                      <img
                        src={userAvatar}
                        alt={userName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div
                        className={`w-full h-full bg-gradient-to-br ${getAvatarColor()} flex items-center justify-center text-white text-lg font-bold`}
                      >
                        {getInitials()}
                      </div>
                    )}
                  </div>
                </button>

                {isVerified && (
                  <div
                    className="absolute -bottom-1 -left-1 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full p-1 shadow-md border-2 border-indigo-700"
                    title="Cuenta verificada"
                    aria-label="Cuenta verificada"
                  >
                    <BadgeCheck className="w-3 h-3 text-white" />
                  </div>
                )}

                {isAdmin && (
                  <div
                    className="absolute -bottom-1 -right-1 bg-gradient-to-r from-amber-500 to-orange-500 rounded-full p-1 shadow-md border-2 border-indigo-700"
                    title="Administrador"
                    aria-label="Administrador"
                  >
                    <Crown className="w-3 h-3 text-white" />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center gap-1 max-w-full px-2">
                <h2 className="text-base font-bold text-white leading-tight truncate">
                  {userName}
                </h2>
                {isVerified && (
                  <BadgeCheck
                    className="w-4 h-4 text-sky-300 shrink-0"
                    aria-label="Verificado"
                  />
                )}
              </div>

              {userEmail && (
                <p className="text-xs text-white/85 truncate max-w-full px-2 mt-0.5">
                  {userEmail}
                </p>
              )}

              {(isVerified || isAdmin) && (
                <div className="flex flex-wrap items-center justify-center gap-1.5 mt-2">
                  {isVerified && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/25 text-sky-100 border border-sky-300/40">
                      <BadgeCheck className="w-3 h-3 text-sky-200" />
                      Verificada
                    </span>
                  )}
                  {isAdmin && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/25 text-amber-100 border border-amber-300/40">
                      <ShieldCheck className="w-3 h-3 text-amber-200" />
                      Admin
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-4">
          {menuSections.map((section, idx) => {
            if (section.hidden) return null;

            return (
              <div key={section.title} className="space-y-1">
                <div className="flex items-center gap-2 px-2">
                  <div className="w-1 h-3 bg-gradient-to-b from-blue-400 to-purple-500 rounded-full" />
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider ${
                      isDarkMode ? 'text-slate-300' : 'text-gray-500'
                    }`}
                  >
                    {section.title}
                  </span>
                </div>

                <div className="space-y-1">
                  {section.items.map((item) => {
                    const clr = getColorClasses(item.color);
                    const isActive =
                      location.pathname === item.path ||
                      (item.path !== '/' && location.pathname.startsWith(`${item.path}/`));

                    return (
                      <button
                        key={`${idx}-${item.path}-${item.label}`}
                        type="button"
                        onClick={() => handleNavigation(item.path)}
                        className={`
                          w-full flex items-center gap-3 px-3 py-2 rounded-xl
                          transition-colors duration-150 group border
                          ${
                            isActive
                              ? `${clr.activeBg} ${clr.border}`
                              : `border-transparent ${
                                  isDarkMode ? 'hover:bg-white/10' : 'hover:bg-gray-100'
                                }`
                          }
                        `}
                      >
                        <div className={`p-2 rounded-lg ${clr.bg} ${clr.text}`}>
                          {item.icon}
                        </div>

                        <span
                          className={`flex-1 text-left text-sm font-medium truncate ${
                            isDarkMode ? 'text-slate-100' : 'text-gray-800'
                          }`}
                        >
                          {item.label}
                        </span>

                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${clr.bg} ${clr.text} border ${clr.border}`}
                          >
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        )}

                        <ChevronRight
                          className={`w-4 h-4 transition-transform group-hover:translate-x-0.5 ${
                            isActive ? clr.text : isDarkMode ? 'text-slate-400' : 'text-gray-400'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div
          className={`p-3 border-t shrink-0 ${
            isDarkMode ? 'border-white/15' : 'border-gray-200'
          }`}
        >
          <button
            type="button"
            onClick={handleLogoutClick}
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
              onClick={handleCancelLogout}
            />

            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 16 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`
                relative w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl border
                ${isDarkMode ? 'bg-[#141418] border-white/15' : 'bg-white border-gray-200'}
              `}
            >
              <div className="bg-gradient-to-r from-red-500 to-red-600 px-5 py-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <LogOut className="w-5 h-5" />
                  Cerrar sesión
                </h3>
              </div>

              <div className="p-5">
                <div className="flex justify-center mb-4">
                  <div className="w-16 h-16 rounded-full border-2 border-red-500/50 overflow-hidden shadow-md">
                    {userAvatar ? (
                      <img
                        src={userAvatar}
                        alt={userName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className={`w-full h-full bg-gradient-to-br ${getAvatarColor()} flex items-center justify-center text-white text-xl font-bold`}
                      >
                        {getInitials()}
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-center mb-5">
                  <p className={`text-base font-semibold mb-1 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                    ¿Cerrar sesión?
                  </p>
                  <p className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                    Podrás volver a iniciar sesión cuando quieras
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleCancelLogout}
                    disabled={isLoggingOut}
                    className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 ${
                      isDarkMode
                        ? 'bg-white/10 hover:bg-white/15 text-gray-200 border border-white/15'
                        : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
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

export default LeftMenu;