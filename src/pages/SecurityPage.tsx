// src/pages/SecurityPage.tsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Lock,
  Globe,
  History,
  AlertTriangle,
  ArrowLeft,
  LogOut,
  Clock,
  Activity,
  Monitor,
  CheckCircle,
  XCircle,
  Fingerprint,
  Key,
  Smartphone,
  ChevronRight,
  Loader2,
  Filter,
  ShieldAlert,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';
import DeviceInfo from '../contexts/components/Security/DeviceInfo';
import { TwoFactorSetup } from '../contexts/components/auth/TwoFactorSetup';
import { PasskeyLogin } from '../contexts/components/auth/PasskeyLogin';
import { api, type PasskeyCredential } from '../services/api';
import {
  securityService,
  type SessionItem,
  type LoginHistoryItem,
  type SecurityChangeItem,
  type SecurityStats,
} from '../services/securityService';

// ============================================
// PALETA ESTILO FLUTTER PLAY
// ============================================

const FP_DARK = {
  background: '#0A0A0A',
  surface: '#141414',
  surfaceElevated: '#1A1A1A',
  border: 'rgba(255, 255, 255, 0.08)',
  text: '#FFFFFF',
  textSecondary: '#94A3B8',
  primary: '#2979FF',
  secondary: '#00E676',
  success: '#00E676',
  warning: '#FF9800',
  error: '#FF1744',
  info: '#2979FF',
};

const FP_LIGHT = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#F1F5F9',
  border: 'rgba(15, 23, 42, 0.1)',
  text: '#0F172A',
  textSecondary: '#64748B',
  primary: '#2979FF',
  secondary: '#00C853',
  success: '#00C853',
  warning: '#F57C00',
  error: '#D50000',
  info: '#2979FF',
};

type TabId =
  | 'general'
  | 'auth'
  | 'sessions'
  | 'login-history'
  | 'security-changes'
  | 'danger';

const isLocalDev = (): boolean => {
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h.startsWith('192.168.');
};

const normalizeLoginType = (raw: string): string => {
  const t = (raw || '').toLowerCase().trim();
  if (t.includes('password') || t === 'pwd') return 'password';
  if (t.includes('otp')) return 'otp';
  if (t.includes('2fa') || t.includes('totp')) return '2fa';
  if (t.includes('passkey') || t.includes('webauthn')) return 'passkey';
  return t;
};

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'general', label: 'General', icon: <Shield className="w-4 h-4 shrink-0" /> },
  { id: 'auth', label: 'Autenticación', icon: <Lock className="w-4 h-4 shrink-0" /> },
  { id: 'sessions', label: 'Sesiones', icon: <Globe className="w-4 h-4 shrink-0" /> },
  { id: 'login-history', label: 'Accesos', icon: <History className="w-4 h-4 shrink-0" /> },
  { id: 'security-changes', label: 'Cambios', icon: <AlertTriangle className="w-4 h-4 shrink-0" /> },
  { id: 'danger', label: 'Peligro', icon: <AlertTriangle className="w-4 h-4 shrink-0" /> },
];

export default function SecurityPage() {
  const navigate = useNavigate();
  const { isDarkMode } = useTheme();
  const { logout, user } = useAuth();
  const isDevelopment = useMemo(() => isLocalDev(), []);
  const colors = isDarkMode ? FP_DARK : FP_LIGHT;

  const [activeTab, setActiveTab] = useState<TabId>('general');
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [showRevokeAllModal, setShowRevokeAllModal] = useState(false);

  // Estados funcionales de la pestaña Autenticación
  const [showPasswordDropdown, setShowPasswordDropdown] = useState(false);
  const [show2FADropdown, setShow2FADropdown] = useState(false);
  const [show2FASetup, setShow2FASetup] = useState(false);
  const [showDisable2FAConfirm, setShowDisable2FAConfirm] = useState(false);
  const [busy2FA, setBusy2FA] = useState(false);

  const [showPasskeyDropdown, setShowPasskeyDropdown] = useState(false);
  const [showPasskeyRegister, setShowPasskeyRegister] = useState(false);
  const [passkeys, setPasskeys] = useState<PasskeyCredential[]>([]);
  const [loadingPasskeys, setLoadingPasskeys] = useState(false);
  const [passkeyDeviceName, setPasskeyDeviceName] = useState('');
  const [passkeyKey, setPasskeyKey] = useState(0);
  const [deletingPasskeyId, setDeletingPasskeyId] = useState<string | null>(null);

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loginHistory, setLoginHistory] = useState<LoginHistoryItem[]>([]);
  const [securityChanges, setSecurityChanges] = useState<SecurityChangeItem[]>([]);
  const [stats, setStats] = useState<SecurityStats | null>(null);

  const [historyFilter, setHistoryFilter] = useState<string>('all');
  const [changesFilter, setChangesFilter] = useState<string>('all');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showNotice = useCallback((type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 3500);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sStats, sSessions, sHistory, sChanges] = await Promise.all([
        securityService.getSecurityStats(),
        securityService.getSessions(),
        securityService.getLoginHistory(30, 0),
        securityService.getSecurityChanges(30, 0),
      ]);
      setStats(sStats);
      setSessions(sSessions);
      setLoginHistory(sHistory);
      setSecurityChanges(sChanges);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Error cargando seguridad');
    } finally {
      setLoading(false);
    }
  }, [showNotice]);

  const loadPasskeys = useCallback(async () => {
    if (!isDevelopment) return;
    setLoadingPasskeys(true);
    try {
      const data = await api.getPasskeys();
      setPasskeys(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error cargando passkeys:', err);
    } finally {
      setLoadingPasskeys(false);
    }
  }, [isDevelopment]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (isDevelopment && activeTab === 'auth') {
      loadPasskeys();
    }
  }, [isDevelopment, activeTab, loadPasskeys]);

  const handleDisable2FA = async () => {
    setBusy2FA(true);
    try {
      await api.disableTwoFactor();
      setShowDisable2FAConfirm(false);
      showNotice('success', '2FA desactivado correctamente');
      await loadAll();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Error al desactivar 2FA');
    } finally {
      setBusy2FA(false);
    }
  };

  const handleDeletePasskey = async (credentialId: string) => {
    if (!window.confirm('¿Eliminar esta passkey?')) return;
    setDeletingPasskeyId(credentialId);
    try {
      const ok = await api.deletePasskey(credentialId, user?.id || '');
      if (ok) {
        setPasskeys((prev) =>
          prev.filter((p) => p.id !== credentialId && p.credential_id !== credentialId)
        );
        showNotice('success', 'Passkey eliminada');
        await loadAll();
      } else {
        showNotice('error', 'No se pudo eliminar la passkey');
      }
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Error al eliminar passkey');
    } finally {
      setDeletingPasskeyId(null);
    }
  };

  const securityScore = Math.min(100, Math.max(0, stats?.security_score ?? 40));
  const shieldColor =
    securityScore < 40
      ? colors.error
      : securityScore < 70
      ? colors.warning
      : colors.success;
  const shieldStatus =
    securityScore < 40
      ? 'Seguridad Crítica'
      : securityScore < 70
      ? 'Seguridad Media'
      : 'Seguridad Alta';
  const shieldLevel =
    securityScore < 40 ? 'Bajo' : securityScore < 70 ? 'Medio' : 'Alto';
  const isHighSecurity = securityScore >= 70;

  const is2FAEnabled = Boolean(stats?.has_2fa);
  const hasPasskey = Boolean(stats?.has_passkey);
  const totalLogins = stats?.total_logins ?? 0;
  const uniqueDevices = stats?.unique_devices ?? 0;
  const otherSessionsCount = sessions.filter((s) => !s.is_current).length;

  // Fallback para "Último acceso" usando la sesión actual si login_history se limpió
  const currentSessionFallback = useMemo(
    () => sessions.find((s) => s.is_current) || sessions[0] || null,
    [sessions]
  );

  const lastAccessDisplay = useMemo(() => {
    if (stats?.last_login?.date) {
      return {
        date: new Date(stats.last_login.date).toLocaleString(),
        detail: `${stats.last_login.device || 'Dispositivo'} • ${stats.last_login.ip || 'IP desconocida'}`,
      };
    }
    if (loginHistory[0]?.created_at) {
      return {
        date: new Date(loginHistory[0].created_at).toLocaleString(),
        detail: `${loginHistory[0].device_name || 'Dispositivo'} • ${loginHistory[0].ip_address || 'IP desconocida'}`,
      };
    }
    if (currentSessionFallback?.last_activity) {
      return {
        date: new Date(currentSessionFallback.last_activity).toLocaleString(),
        detail: `${currentSessionFallback.device_name || 'Sesión actual'} • ${currentSessionFallback.ip_address || 'IP desconocida'}`,
      };
    }
    return null;
  }, [stats, loginHistory, currentSessionFallback]);

  // Conteo normalizado por tipo de acceso
  const historyCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: loginHistory.length,
      password: 0,
      otp: 0,
      '2fa': 0,
      passkey: 0,
    };
    loginHistory.forEach((item) => {
      const norm = normalizeLoginType(item.login_type);
      if (counts[norm] !== undefined) counts[norm] += 1;
    });
    return counts;
  }, [loginHistory]);

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return loginHistory;
    return loginHistory.filter(
      (item) => normalizeLoginType(item.login_type) === historyFilter
    );
  }, [loginHistory, historyFilter]);

  const filteredChanges = useMemo(
    () =>
      changesFilter === 'all'
        ? securityChanges
        : securityChanges.filter((i) => i.change_type === changesFilter),
    [securityChanges, changesFilter]
  );

  const lastChangeTimeAgo = useMemo(() => {
    if (securityChanges.length === 0) return null;
    const diffMinutes = Math.floor(
      (Date.now() - new Date(securityChanges[0].created_at).getTime()) / 60000
    );
    if (diffMinutes < 1) return 'hace menos de un minuto';
    if (diffMinutes === 1) return 'hace 1 minuto';
    if (diffMinutes < 60) return `hace ${diffMinutes} minutos`;
    if (diffMinutes < 120) return 'hace 1 hora';
    if (diffMinutes < 1440) return `hace ${Math.floor(diffMinutes / 60)} horas`;
    return `hace ${Math.floor(diffMinutes / 1440)} días`;
  }, [securityChanges]);

  const handleRevokeSession = async (session: SessionItem) => {
    const msg = session.is_current
      ? '¿Cerrar tu sesión actual? Serás redirigido al inicio de sesión.'
      : `¿Cerrar sesión en "${session.device_name}"?`;
    if (!window.confirm(msg)) return;

    setRevokingId(session.id);
    try {
      if (session.is_current) {
        await securityService.revokeCurrentSession();
        await logout();
        navigate('/login', { replace: true });
        return;
      }
      await securityService.revokeSession(session.id);
      showNotice('success', 'Sesión cerrada correctamente');
      await loadAll();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'No se pudo cerrar la sesión');
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeAll = async () => {
    setShowRevokeAllModal(false);
    setRevokingAll(true);
    try {
      await securityService.revokeAllSessions(true, true);
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Error al cerrar sesiones');
    } finally {
      setRevokingAll(false);
    }
  };

  const handleClearHistory = async () => {
    if (clearingHistory || loginHistory.length === 0) return;
    if (
      !window.confirm(
        '¿Limpiar el historial de accesos anteriores? Tu sesión actual permanecerá activa y tu puntaje de seguridad no se verá afectado.'
      )
    )
      return;

    setClearingHistory(true);
    try {
      // include_login_history = true, include_sessions = false (preserva la sesión actual)
      await securityService.clearHistory(true, false);
      setLoginHistory([]);
      setHistoryFilter('all');
      showNotice('success', 'Historial limpiado. Tu sesión actual sigue activa.');
      await loadAll();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'No se pudo eliminar el historial');
    } finally {
      setClearingHistory(false);
    }
  };

  const getLoginTypeMeta = (raw: string) => {
    const norm = normalizeLoginType(raw);
    if (norm === 'password') {
      return { label: 'Contraseña', icon: <Key className="w-4 h-4" />, color: colors.primary };
    }
    if (norm === 'otp') {
      return { label: 'Código OTP', icon: <Smartphone className="w-4 h-4" />, color: '#8B5CF6' };
    }
    if (norm === '2fa') {
      return { label: 'Autenticación 2FA', icon: <Shield className="w-4 h-4" />, color: colors.success };
    }
    if (norm === 'passkey') {
      return { label: 'Passkey (Biométrico)', icon: <Fingerprint className="w-4 h-4" />, color: '#06B6D4' };
    }
    return { label: raw || 'Acceso', icon: <Key className="w-4 h-4" />, color: colors.primary };
  };

  const getChangeTypeLabel = (t: string) => {
    if (t === 'password_change') return 'Cambio de contraseña';
    if (t === 'password_reset') return 'Recuperación de contraseña';
    if (t === '2fa_enable') return 'Activación de 2FA';
    if (t === '2fa_disable') return 'Desactivación de 2FA';
    return t.replace(/_/g, ' ');
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-screen transition-colors duration-200"
      style={{ backgroundColor: colors.background, color: colors.text }}
    >
      {/* Header sticky con título y subtítulo en verde */}
      <div
        className="px-4 py-4 border-b sticky top-0 z-20 backdrop-blur-xl"
        style={{
          backgroundColor: `${colors.background}e6`,
          borderColor: colors.border,
        }}
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 rounded-lg transition-colors hover:bg-white/10"
              style={{ color: colors.success }}
              aria-label="Volver"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-bold leading-tight" style={{ color: colors.success }}>
                Seguridad
              </h1>
              <p className="text-xs font-medium" style={{ color: `${colors.success}cc` }}>
                Protege tu cuenta y tus datos
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors hover:bg-white/10 disabled:opacity-50"
            style={{
              border: `1px solid ${colors.border}`,
              color: colors.textSecondary,
              backgroundColor: `${colors.surface}cc`,
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      {/* Barra de pestañas optimizada */}
      <div
        className="sticky top-[73px] z-10 border-b backdrop-blur-xl"
        style={{
          backgroundColor: `${colors.background}e6`,
          borderColor: colors.border,
        }}
      >
        <div className="max-w-4xl mx-auto flex overflow-x-auto scrollbar-hide md:justify-center px-2">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const activeColor = tab.id === 'danger' ? colors.error : colors.primary;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="flex items-center gap-2 px-4 py-3 font-medium text-sm whitespace-nowrap shrink-0 transition-all duration-200 relative hover:bg-white/5"
                style={{ color: isActive ? activeColor : colors.textSecondary }}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute bottom-0 left-0 right-0 h-0.5"
                    style={{
                      backgroundColor: activeColor,
                      boxShadow: `0 0 8px ${activeColor}`,
                    }}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notificación flotante */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="max-w-4xl mx-auto px-4 pt-4"
          >
            <div
              className="rounded-xl px-4 py-3 text-sm flex items-center gap-2"
              style={{
                backgroundColor:
                  notice.type === 'success' ? `${colors.success}15` : `${colors.error}15`,
                border: `1px solid ${
                  notice.type === 'success' ? `${colors.success}40` : `${colors.error}40`
                }`,
                color: notice.type === 'success' ? colors.success : colors.error,
              }}
            >
              {notice.type === 'success' ? (
                <CheckCircle className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{notice.text}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contenido principal */}
      <div className="flex justify-center">
        <div className="w-full max-w-4xl p-4 pb-12">
          {loading && !stats ? (
            <div className="py-20 flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin" style={{ color: colors.primary }} />
              <p className="text-sm" style={{ color: colors.textSecondary }}>
                Cargando centro de seguridad...
              </p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {/* ============ 1. GENERAL ============ */}
                {activeTab === 'general' && (
                  <div className="space-y-6">
                    <div
                      className="rounded-2xl p-6 text-center"
                      style={{
                        background: `linear-gradient(135deg, ${shieldColor}12, ${colors.surface}cc)`,
                        border: `1px solid ${shieldColor}35`,
                      }}
                    >
                      <div className="flex flex-col items-center">
                        {/* Escudo = Logo React */}
                        <div className="flex items-center justify-center gap-4 sm:gap-6 mb-4">
                          {/* Escudo animado */}
                          <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center">
                            <motion.div
                              aria-hidden="true"
                              animate={{
                                scale: isHighSecurity ? [1, 1.24, 1] : [1, 1.12, 1],
                                opacity: isHighSecurity ? [0.45, 0, 0.45] : [0.35, 0.08, 0.35],
                              }}
                              transition={{
                                duration: isHighSecurity ? 2.6 : 1.8,
                                repeat: Infinity,
                                ease: 'easeInOut',
                              }}
                              className="absolute inset-1 rounded-full pointer-events-none"
                              style={{
                                border: `2px solid ${shieldColor}`,
                                boxShadow: `0 0 28px ${shieldColor}55`,
                              }}
                            />
                            <motion.div
                              animate={{ y: [0, -3, 0], scale: [1, 1.04, 1] }}
                              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                              className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center"
                              style={{
                                backgroundColor: `${shieldColor}20`,
                                boxShadow: `0 0 32px ${shieldColor}45`,
                                border: `1px solid ${shieldColor}55`,
                              }}
                            >
                              <Shield
                                className="w-10 h-10 sm:w-12 sm:h-12"
                                style={{ color: shieldColor }}
                              />
                            </motion.div>
                          </div>

                          {/* Símbolo = */}
                          <span
                            className="text-3xl sm:text-4xl font-bold select-none"
                            style={{ color: colors.textSecondary }}
                          >
                            =
                          </span>

                          {/* Logo de React del mismo tamaño */}
                          <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center">
                            <motion.div
                              aria-hidden="true"
                              animate={{
                                scale: [1, 1.18, 1],
                                opacity: [0.35, 0.05, 0.35],
                              }}
                              transition={{
                                duration: 2.8,
                                repeat: Infinity,
                                ease: 'easeInOut',
                              }}
                              className="absolute inset-1 rounded-full pointer-events-none"
                              style={{
                                border: '2px solid #00D8FF',
                                boxShadow: '0 0 24px rgba(0, 216, 255, 0.45)',
                              }}
                            />
                            <motion.div
                              animate={{ rotate: 360 }}
                              transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                              className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center"
                              style={{
                                backgroundColor: 'rgba(0, 216, 255, 0.12)',
                                boxShadow: '0 0 28px rgba(0, 216, 255, 0.35)',
                                border: '1px solid rgba(0, 216, 255, 0.45)',
                              }}
                            >
                              <svg
                                viewBox="-11.5 -10.23174 23 20.46348"
                                className="w-10 h-10 sm:w-12 sm:h-12"
                                aria-label="Logo de React"
                              >
                                <circle cx="0" cy="0" r="2.05" fill="#00D8FF" />
                                <g stroke="#00D8FF" strokeWidth="1" fill="none">
                                  <ellipse rx="11" ry="4.2" />
                                  <ellipse rx="11" ry="4.2" transform="rotate(60)" />
                                  <ellipse rx="11" ry="4.2" transform="rotate(120)" />
                                </g>
                              </svg>
                            </motion.div>
                          </div>
                        </div>

                        <h3 className="text-xl font-bold mb-1" style={{ color: colors.text }}>
                          {shieldStatus}
                        </h3>
                        <p className="text-sm mb-5" style={{ color: colors.textSecondary }}>
                          Tu cuenta está protegida
                        </p>

                        <div className="w-full max-w-md text-left">
                          <div className="flex justify-between items-center mb-2">
                            <span className="font-medium text-sm" style={{ color: colors.text }}>
                              Nivel de seguridad
                            </span>
                            <span className="font-bold text-sm" style={{ color: shieldColor }}>
                              {securityScore}% - {shieldLevel}
                            </span>
                          </div>
                          <div
                            className="w-full h-4 rounded-full overflow-hidden"
                            style={{ backgroundColor: colors.border }}
                          >
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${securityScore}%` }}
                              transition={{ duration: 0.8, ease: 'easeOut' }}
                              className="h-4 rounded-full"
                              style={{
                                background: `linear-gradient(90deg, ${shieldColor}, ${shieldColor}cc)`,
                                boxShadow: `0 0 10px ${shieldColor}80`,
                              }}
                            />
                          </div>
                          <div className="flex justify-between mt-2 text-xs">
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colors.error }} />
                              <span style={{ color: colors.textSecondary }}>0-40%</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colors.warning }} />
                              <span style={{ color: colors.textSecondary }}>41-70%</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colors.success }} />
                              <span style={{ color: colors.textSecondary }}>71-100%</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Último acceso (con fallback a la sesión actual) */}
                    <div
                      className="rounded-xl p-4 text-center"
                      style={{
                        backgroundColor: `${colors.surface}cc`,
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      <div className="flex items-center justify-center gap-2 mb-1">
                        <Clock className="w-4 h-4" style={{ color: colors.primary }} />
                        <span className="text-sm font-medium" style={{ color: colors.textSecondary }}>
                          Último acceso
                        </span>
                      </div>
                      <p className="text-lg font-semibold" style={{ color: colors.text }}>
                        {lastAccessDisplay ? lastAccessDisplay.date : 'No disponible'}
                      </p>
                      {lastAccessDisplay && (
                        <p className="text-xs mt-1" style={{ color: colors.textSecondary }}>
                          {lastAccessDisplay.detail}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <Activity className="w-4 h-4" style={{ color: colors.primary }} />
                        <h3 className="font-semibold text-sm" style={{ color: colors.text }}>
                          Estadísticas de seguridad
                        </h3>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div
                          className="rounded-xl p-4"
                          style={{
                            backgroundColor: `${colors.surface}cc`,
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center mb-2"
                            style={{ backgroundColor: `${colors.primary}15`, color: colors.primary }}
                          >
                            <Activity className="w-5 h-5" />
                          </div>
                          <p className="text-2xl font-bold" style={{ color: colors.text }}>
                            {totalLogins}
                          </p>
                          <p className="text-xs mt-1 font-medium" style={{ color: colors.textSecondary }}>
                            Inicios de sesión
                          </p>
                          <p className="text-xs mt-1" style={{ color: colors.textSecondary }}>
                            {totalLogins > 0 ? 'Total de accesos' : 'Sin actividad registrada'}
                          </p>
                        </div>

                        <div
                          className="rounded-xl p-4"
                          style={{
                            backgroundColor: `${colors.surface}cc`,
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center mb-2"
                            style={{ backgroundColor: `${colors.primary}15`, color: colors.primary }}
                          >
                            <Monitor className="w-5 h-5" />
                          </div>
                          <p className="text-2xl font-bold" style={{ color: colors.text }}>
                            {uniqueDevices}
                          </p>
                          <p className="text-xs mt-1 font-medium" style={{ color: colors.textSecondary }}>
                            Dispositivos únicos
                          </p>
                          <p className="text-xs mt-1" style={{ color: colors.textSecondary }}>
                            {uniqueDevices > 0 ? 'Equipos conectados' : 'Sin dispositivos'}
                          </p>
                        </div>

                        <div
                          className="rounded-xl p-4"
                          style={{
                            backgroundColor: `${colors.surface}cc`,
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center mb-2"
                            style={{
                              backgroundColor: `${is2FAEnabled ? colors.success : colors.warning}15`,
                              color: is2FAEnabled ? colors.success : colors.warning,
                            }}
                          >
                            {is2FAEnabled ? (
                              <CheckCircle className="w-5 h-5" />
                            ) : (
                              <AlertTriangle className="w-5 h-5" />
                            )}
                          </div>
                          <p className="text-xl font-bold" style={{ color: colors.text }}>
                            {is2FAEnabled ? 'Activado' : 'Desactivado'}
                          </p>
                          <p className="text-xs mt-1 font-medium" style={{ color: colors.textSecondary }}>
                            2FA
                          </p>
                          <p className="text-xs mt-1" style={{ color: colors.textSecondary }}>
                            {is2FAEnabled ? 'Doble factor activo' : 'Recomendamos activarlo'}
                          </p>
                        </div>

                        <div
                          className="rounded-xl p-4"
                          style={{
                            backgroundColor: `${colors.surface}cc`,
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center mb-2"
                            style={{
                              backgroundColor: `${hasPasskey ? colors.success : colors.warning}15`,
                              color: hasPasskey ? colors.success : colors.warning,
                            }}
                          >
                            <Fingerprint className="w-5 h-5" />
                          </div>
                          <p className="text-xl font-bold" style={{ color: colors.text }}>
                            {hasPasskey ? 'Activado' : 'Desactivado'}
                          </p>
                          <p className="text-xs mt-1 font-medium" style={{ color: colors.textSecondary }}>
                            Passkey
                          </p>
                          <p className="text-xs mt-1" style={{ color: colors.textSecondary }}>
                            {hasPasskey ? 'Autenticación biométrica' : 'Sin registrar'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div
                      className="rounded-xl p-4"
                      style={{
                        backgroundColor: `${colors.surface}cc`,
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      <div className="flex items-center gap-2 mb-3">
                        <Shield className="w-4 h-4" style={{ color: colors.primary }} />
                        <h3 className="font-semibold text-sm" style={{ color: colors.text }}>
                          Protección adicional
                        </h3>
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium" style={{ color: colors.text }}>
                            Alertas por correo
                          </p>
                          <p className="text-xs mt-0.5" style={{ color: colors.textSecondary }}>
                            Notificaciones automáticas ante accesos con contraseña, OTP o 2FA
                          </p>
                        </div>
                        <span
                          className="text-xs px-2.5 py-1 rounded-full font-medium"
                          style={{ backgroundColor: `${colors.success}20`, color: colors.success }}
                        >
                          Activado
                        </span>
                      </div>

                      {stats?.recommendations && stats.recommendations.length > 0 && (
                        <div className="mt-4 pt-3 border-t" style={{ borderColor: colors.border }}>
                          <p className="text-xs font-semibold mb-2" style={{ color: colors.warning }}>
                            Recomendaciones
                          </p>
                          {stats.recommendations.map((rec, idx) => (
                            <p key={idx} className="text-xs mb-1" style={{ color: colors.textSecondary }}>
                              • {rec}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ============ 2. AUTENTICACIÓN ============ */}
                {activeTab === 'auth' && (
                  <div className="space-y-4">
                    {/* Cambiar contraseña */}
                    <div
                      className="rounded-xl overflow-hidden transition-colors"
                      style={{
                        backgroundColor: `${colors.surface}cc`,
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      <div
                        onClick={() => setShowPasswordDropdown((v) => !v)}
                        className="flex items-center justify-between p-4 cursor-pointer hover:bg-white/5 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: `${colors.primary}15` }}
                          >
                            <Key className="w-5 h-5" style={{ color: colors.primary }} />
                          </div>
                          <div>
                            <p className="font-medium" style={{ color: colors.text }}>
                              Cambiar contraseña
                            </p>
                            <p className="text-xs mt-0.5" style={{ color: colors.textSecondary }}>
                              Actualiza tu contraseña periódicamente
                            </p>
                          </div>
                        </div>
                        <ChevronRight
                          className={`w-5 h-5 transition-transform ${showPasswordDropdown ? 'rotate-90' : ''}`}
                          style={{ color: colors.textSecondary }}
                        />
                      </div>

                      {showPasswordDropdown && (
                        <div className="px-4 pb-4">
                          <div
                            className="rounded-xl p-4 space-y-3"
                            style={{
                              backgroundColor: `${colors.background}cc`,
                              border: `1px solid ${colors.border}`,
                            }}
                          >
                            <p className="text-xs" style={{ color: colors.textSecondary }}>
                              Te enviaremos un enlace seguro a tu correo electrónico para restablecer tu contraseña.
                            </p>
                            <button
                              type="button"
                              onClick={() => navigate('/forgot-password')}
                              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
                              style={{
                                background: `linear-gradient(135deg, ${colors.primary}, #7C3AED)`,
                              }}
                            >
                              Ir a cambiar contraseña
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Autenticación en Dos Pasos (2FA) */}
                    <div
                      className="rounded-xl overflow-hidden transition-colors"
                      style={{
                        backgroundColor: `${colors.surface}cc`,
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      <div
                        onClick={() => setShow2FADropdown((v) => !v)}
                        className="flex items-center justify-between p-4 cursor-pointer hover:bg-white/5 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center"
                            style={{
                              backgroundColor: `${is2FAEnabled ? colors.success : colors.primary}15`,
                            }}
                          >
                            <Smartphone
                              className="w-5 h-5"
                              style={{ color: is2FAEnabled ? colors.success : colors.primary }}
                            />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-medium" style={{ color: colors.text }}>
                                Autenticación en Dos Pasos (2FA)
                              </p>
                              <span
                                className="px-2 py-0.5 text-xs rounded-full font-medium"
                                style={{
                                  backgroundColor: `${is2FAEnabled ? colors.success : colors.warning}20`,
                                  color: is2FAEnabled ? colors.success : colors.warning,
                                  border: `1px solid ${is2FAEnabled ? colors.success : colors.warning}40`,
                                }}
                              >
                                {is2FAEnabled ? 'Activado' : 'Desactivado'}
                              </span>
                            </div>
                            <p className="text-xs mt-0.5" style={{ color: colors.textSecondary }}>
                              Protege tu cuenta con Google Authenticator
                            </p>
                          </div>
                        </div>
                        <ChevronRight
                          className={`w-5 h-5 transition-transform ${show2FADropdown ? 'rotate-90' : ''}`}
                          style={{ color: colors.textSecondary }}
                        />
                      </div>

                      {show2FADropdown && (
                        <div className="px-4 pb-4">
                          <div
                            className="rounded-xl p-4 space-y-3"
                            style={{
                              backgroundColor: `${colors.background}cc`,
                              border: `1px solid ${colors.border}`,
                            }}
                          >
                            {is2FAEnabled ? (
                              <>
                                <p className="text-xs" style={{ color: colors.success }}>
                                  Tu cuenta está protegida con autenticación de dos factores (TOTP).
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setShowDisable2FAConfirm(true)}
                                  className="w-full py-2.5 rounded-xl text-sm font-semibold transition-colors hover:opacity-90"
                                  style={{
                                    backgroundColor: `${colors.error}20`,
                                    color: colors.error,
                                    border: `1px solid ${colors.error}40`,
                                  }}
                                >
                                  Desactivar 2FA
                                </button>
                              </>
                            ) : (
                              <>
                                <p className="text-xs" style={{ color: colors.textSecondary }}>
                                  Escanea un código QR con Google Authenticator o Authy para añadir una capa extra de seguridad.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setShow2FASetup(true)}
                                  className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
                                  style={{
                                    background: `linear-gradient(135deg, ${colors.success}, ${colors.primary})`,
                                  }}
                                >
                                  Configurar 2FA ahora
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Passkeys (Solo desarrollo / localhost) */}
                    {isDevelopment && (
                      <div
                        className="rounded-xl overflow-hidden"
                        style={{
                          backgroundColor: `${colors.surface}cc`,
                          border: `1px solid ${colors.primary}40`,
                        }}
                      >
                        <div
                          onClick={() => setShowPasskeyDropdown((v) => !v)}
                          className="flex items-center justify-between p-4 cursor-pointer hover:bg-white/5 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-lg flex items-center justify-center"
                              style={{ backgroundColor: `${colors.primary}15` }}
                            >
                              <Fingerprint className="w-5 h-5" style={{ color: colors.primary }} />
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-medium" style={{ color: colors.text }}>
                                  Passkeys (Solo desarrollo)
                                </p>
                                <span
                                  className="px-2 py-0.5 text-xs rounded-full font-medium"
                                  style={{
                                    backgroundColor: `${
                                      passkeys.length > 0 || hasPasskey ? colors.success : colors.warning
                                    }20`,
                                    color:
                                      passkeys.length > 0 || hasPasskey ? colors.success : colors.warning,
                                  }}
                                >
                                  {passkeys.length > 0
                                    ? `${passkeys.length} registrada(s)`
                                    : hasPasskey
                                    ? 'Activado'
                                    : 'Sin registrar'}
                                </span>
                              </div>
                              <p className="text-xs mt-0.5" style={{ color: colors.textSecondary }}>
                                Gestiona tus llaves biométricas directamente aquí en localhost
                              </p>
                            </div>
                          </div>
                          <ChevronRight
                            className={`w-5 h-5 transition-transform ${showPasskeyDropdown ? 'rotate-90' : ''}`}
                            style={{ color: colors.textSecondary }}
                          />
                        </div>

                        {showPasskeyDropdown && (
                          <div className="px-4 pb-4 space-y-3">
                            <button
                              type="button"
                              onClick={() => {
                                setShowPasskeyRegister((v) => !v);
                                setPasskeyDeviceName('');
                                setPasskeyKey((k) => k + 1);
                              }}
                              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
                              style={{
                                background: `linear-gradient(135deg, ${colors.primary}, #7C3AED)`,
                              }}
                            >
                              {showPasskeyRegister ? 'Cancelar registro' : '+ Registrar nueva Passkey'}
                            </button>

                            {showPasskeyRegister && (
                              <div
                                className="rounded-xl p-4 space-y-3"
                                style={{
                                  backgroundColor: `${colors.background}cc`,
                                  border: `1px solid ${colors.primary}40`,
                                }}
                              >
                                <input
                                  type="text"
                                  value={passkeyDeviceName}
                                  onChange={(e) => setPasskeyDeviceName(e.target.value)}
                                  placeholder="Nombre del dispositivo (ej: PC Windows)"
                                  className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                                  style={{
                                    backgroundColor: colors.surface,
                                    color: colors.text,
                                    border: `1px solid ${colors.border}`,
                                  }}
                                />
                                <PasskeyLogin
                                  key={`sec-passkey-${passkeyKey}`}
                                  mode="register"
                                  deviceName={passkeyDeviceName}
                                  onSuccess={async () => {
                                    setShowPasskeyRegister(false);
                                    setPasskeyDeviceName('');
                                    showNotice('success', 'Passkey registrada correctamente');
                                    await Promise.all([loadPasskeys(), loadAll()]);
                                  }}
                                  onError={(msg) => showNotice('error', msg)}
                                />
                              </div>
                            )}

                            {loadingPasskeys ? (
                              <div className="py-4 flex justify-center">
                                <Loader2 className="w-5 h-5 animate-spin" style={{ color: colors.primary }} />
                              </div>
                            ) : passkeys.length > 0 ? (
                              <div className="space-y-2">
                                {passkeys.map((pk) => {
                                  const id = pk.credential_id || pk.id;
                                  return (
                                    <div
                                      key={id}
                                      className="flex items-center justify-between p-3 rounded-xl"
                                      style={{
                                        backgroundColor: `${colors.background}cc`,
                                        border: `1px solid ${colors.border}`,
                                      }}
                                    >
                                      <div className="min-w-0">
                                        <p className="text-sm font-medium truncate" style={{ color: colors.text }}>
                                          {pk.device_name || 'Dispositivo'}
                                        </p>
                                        <p className="text-[11px]" style={{ color: colors.textSecondary }}>
                                          Creada: {new Date(pk.created_at).toLocaleDateString()}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleDeletePasskey(id)}
                                        disabled={deletingPasskeyId === id}
                                        className="p-2 rounded-lg hover:bg-white/10 disabled:opacity-50"
                                        style={{ color: colors.error }}
                                        title="Eliminar passkey"
                                      >
                                        {deletingPasskeyId === id ? (
                                          <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                          <Trash2 className="w-4 h-4" />
                                        )}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-xs text-center py-2" style={{ color: colors.textSecondary }}>
                                No hay passkeys registradas en esta cuenta.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ============ 3. SESIONES ============ */}
                {activeTab === 'sessions' && (
                  <div className="space-y-4">
                    <div
                      className="rounded-xl p-4"
                      style={{
                        background: `linear-gradient(135deg, ${colors.primary}18, ${colors.primary}05)`,
                        border: `1px solid ${colors.primary}35`,
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="p-2.5 rounded-lg"
                            style={{ backgroundColor: `${colors.primary}20` }}
                          >
                            <Shield className="w-5 h-5" style={{ color: colors.primary }} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-bold" style={{ color: colors.text }}>
                                Tu sesión actual
                              </h3>
                              <motion.span
                                animate={{ scale: [1, 1.05, 1] }}
                                transition={{ duration: 2, repeat: Infinity }}
                                className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                                style={{
                                  backgroundColor: `${colors.success}20`,
                                  color: colors.success,
                                  border: `1px solid ${colors.success}40`,
                                }}
                              >
                                Activa
                              </motion.span>
                            </div>
                            <p className="text-xs mt-0.5" style={{ color: colors.textSecondary }}>
                              {sessions.length <= 1
                                ? 'Solo este dispositivo está conectado'
                                : `${sessions.length} dispositivos conectados`}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {otherSessionsCount > 0 && (
                      <div
                        className="rounded-xl p-3 flex items-start gap-2"
                        style={{
                          backgroundColor: `${colors.warning}10`,
                          border: `1px solid ${colors.warning}30`,
                        }}
                      >
                        <AlertTriangle
                          className="w-4 h-4 shrink-0 mt-0.5"
                          style={{ color: colors.warning }}
                        />
                        <div>
                          <p className="text-xs font-medium" style={{ color: colors.text }}>
                            Hay {otherSessionsCount}{' '}
                            {otherSessionsCount === 1 ? 'sesión activa' : 'sesiones activas'} en
                            otros dispositivos
                          </p>
                          <p className="text-[10px] mt-0.5" style={{ color: colors.textSecondary }}>
                            Si no reconoces alguno, ciérralo por seguridad
                          </p>
                        </div>
                      </div>
                    )}

                    <div
                      className="rounded-xl overflow-hidden"
                      style={{
                        backgroundColor: `${colors.surface}cc`,
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      <div
                        className="px-4 py-3 border-b flex items-center justify-between"
                        style={{
                          borderColor: colors.border,
                          backgroundColor: `${colors.background}40`,
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <Globe className="w-4 h-4" style={{ color: colors.primary }} />
                          <h4 className="text-sm font-bold" style={{ color: colors.text }}>
                            Dispositivos conectados
                          </h4>
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold"
                            style={{
                              backgroundColor: `${colors.primary}20`,
                              color: colors.primary,
                            }}
                          >
                            {sessions.length}
                          </span>
                        </div>
                      </div>

                      {sessions.length === 0 ? (
                        <div className="px-4 py-10 text-center">
                          <Globe
                            className="w-12 h-12 mx-auto mb-3 opacity-40"
                            style={{ color: colors.textSecondary }}
                          />
                          <p className="text-sm" style={{ color: colors.textSecondary }}>
                            No hay sesiones activas
                          </p>
                        </div>
                      ) : (
                        sessions.map((session) => (
                          <div
                            key={session.id}
                            className="flex items-center justify-between px-4 py-3 border-b last:border-b-0 transition-colors hover:bg-white/5"
                            style={{
                              borderColor: colors.border,
                              backgroundColor: session.is_current
                                ? `${colors.primary}0D`
                                : 'transparent',
                            }}
                          >
                            <div className="flex-1 min-w-0">
                              <DeviceInfo
                                deviceType={session.device_type}
                                deviceBrand={session.device_brand}
                                deviceModel={session.device_model}
                                deviceName={session.device_name}
                                browser={session.browser}
                                os={session.os}
                                ipAddress={session.ip_address}
                                lastActivity={session.last_activity}
                                showIp
                                showLastActivity
                                size="md"
                              />
                            </div>
                            <div className="flex items-center gap-2 ml-3 shrink-0">
                              <span
                                className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                                style={{
                                  backgroundColor: session.is_current
                                    ? `${colors.success}20`
                                    : `${colors.border}`,
                                  color: session.is_current
                                    ? colors.success
                                    : colors.textSecondary,
                                  border: `1px solid ${
                                    session.is_current ? `${colors.success}40` : colors.border
                                  }`,
                                }}
                              >
                                {session.is_current ? 'Actual' : 'Activa'}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRevokeSession(session)}
                                disabled={revokingId === session.id || revokingAll}
                                className="p-2 rounded-lg transition-colors hover:bg-white/10 disabled:opacity-50"
                                style={{ color: colors.error }}
                                title={
                                  session.is_current
                                    ? 'Cerrar sesión actual'
                                    : 'Cerrar sesión en este dispositivo'
                                }
                              >
                                {revokingId === session.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <LogOut className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        ))
                      )}

                      <div className="border-t" style={{ borderColor: colors.border }}>
                        <button
                          type="button"
                          onClick={() => setShowRevokeAllModal(true)}
                          disabled={revokingAll || sessions.length === 0}
                          className="w-full flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/5 disabled:opacity-50"
                        >
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: `${colors.error}20` }}
                          >
                            <LogOut className="w-5 h-5" style={{ color: colors.error }} />
                          </div>
                          <div className="flex-1 text-left">
                            <p className="font-medium text-sm" style={{ color: colors.error }}>
                              Cerrar todas las sesiones
                            </p>
                            <p className="text-xs" style={{ color: colors.textSecondary }}>
                              Finalizar sesión en todos los dispositivos
                            </p>
                          </div>
                          <ChevronRight className="w-5 h-5" style={{ color: colors.textSecondary }} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ============ 4. ACCESOS (INICIOS DE SESIÓN) ============ */}
                {activeTab === 'login-history' && (
                  <div
                    className="rounded-xl overflow-hidden"
                    style={{
                      backgroundColor: `${colors.surface}cc`,
                      border: `1px solid ${colors.border}`,
                    }}
                  >
                    <div
                      className="px-4 py-3 border-b flex items-center justify-between gap-2 overflow-x-auto"
                      style={{ borderColor: colors.border }}
                    >
                      <div className="flex items-center gap-2">
                        <Filter className="w-4 h-4 shrink-0" style={{ color: colors.textSecondary }} />
                        {[
                          { value: 'all', label: 'Todos' },
                          { value: 'password', label: 'Contraseña' },
                          { value: 'otp', label: 'OTP' },
                          { value: '2fa', label: '2FA' },
                          { value: 'passkey', label: 'Passkey' },
                        ].map((opt) => {
                          const isSelected = historyFilter === opt.value;
                          const count = historyCounts[opt.value] ?? 0;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setHistoryFilter(opt.value)}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs whitespace-nowrap transition-all"
                              style={{
                                color: isSelected ? colors.primary : colors.textSecondary,
                                backgroundColor: isSelected ? `${colors.primary}20` : 'transparent',
                                fontWeight: isSelected ? 600 : 400,
                              }}
                            >
                              <span>{opt.label}</span>
                              <span
                                className="text-[10px] px-1.5 py-0.2 rounded-full"
                                style={{
                                  backgroundColor: isSelected ? `${colors.primary}30` : colors.border,
                                  color: isSelected ? colors.primary : colors.textSecondary,
                                }}
                              >
                                {count}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {loginHistory.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearHistory}
                          disabled={clearingHistory}
                          className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline whitespace-nowrap disabled:opacity-50"
                          style={{ color: colors.error }}
                        >
                          {clearingHistory ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                          {clearingHistory ? 'Limpiando...' : 'Limpiar'}
                        </button>
                      )}
                    </div>

                    {filteredHistory.length === 0 ? (
                      <div className="px-4 py-10 text-center space-y-2">
                        <History
                          className="w-12 h-12 mx-auto opacity-40"
                          style={{ color: colors.textSecondary }}
                        />
                        <p className="text-sm" style={{ color: colors.textSecondary }}>
                          {historyFilter === 'all'
                            ? 'No hay inicios de sesión registrados'
                            : 'No hay accesos registrados para este filtro'}
                        </p>
                        {historyFilter !== 'all' ? (
                          <button
                            type="button"
                            onClick={() => setHistoryFilter('all')}
                            className="text-xs underline"
                            style={{ color: colors.primary }}
                          >
                            Ver todos los accesos
                          </button>
                        ) : (
                          <p className="text-xs opacity-75" style={{ color: colors.textSecondary }}>
                            Los nuevos registros aparecerán aquí la próxima vez que inicies sesión.
                          </p>
                        )}
                      </div>
                    ) : (
                      filteredHistory.map((login) => {
                        const meta = getLoginTypeMeta(login.login_type);
                        return (
                          <div
                            key={login.id}
                            className="flex items-start gap-3 px-4 py-3 border-b last:border-b-0"
                            style={{ borderColor: colors.border }}
                          >
                            <div
                              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${meta.color}1A`, color: meta.color }}
                            >
                              {meta.icon}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <span
                                  className="text-xs font-semibold px-2 py-0.5 rounded-full"
                                  style={{
                                    backgroundColor: `${meta.color}18`,
                                    color: meta.color,
                                    border: `1px solid ${meta.color}35`,
                                  }}
                                >
                                  {meta.label}
                                </span>
                                {login.status === 'success' ? (
                                  <CheckCircle className="w-3.5 h-3.5" style={{ color: colors.success }} />
                                ) : (
                                  <XCircle className="w-3.5 h-3.5" style={{ color: colors.error }} />
                                )}
                                {login.alert_sent && (
                                  <span
                                    className="text-[10px] px-2 py-0.5 rounded-full"
                                    style={{
                                      backgroundColor: `${colors.primary}20`,
                                      color: colors.primary,
                                    }}
                                  >
                                    Alerta enviada
                                  </span>
                                )}
                              </div>
                              <DeviceInfo
                                deviceType={login.device_type}
                                deviceBrand={login.device_brand}
                                deviceModel={login.device_model}
                                deviceName={login.device_name}
                                browser={login.browser}
                                os={login.os}
                                ipAddress={login.ip_address}
                                lastActivity={login.created_at}
                                showIp
                                showLastActivity
                                size="sm"
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* ============ 5. CAMBIOS DE SEGURIDAD ============ */}
                {activeTab === 'security-changes' && (
                  <div className="space-y-4">
                    <div
                      className="rounded-xl overflow-hidden"
                      style={{
                        backgroundColor: `${colors.surface}cc`,
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      <div
                        className="px-4 py-3 border-b flex items-center gap-2 overflow-x-auto"
                        style={{ borderColor: colors.border }}
                      >
                        <Filter className="w-4 h-4 shrink-0" style={{ color: colors.textSecondary }} />
                        {[
                          { value: 'all', label: 'Todos' },
                          { value: 'password_change', label: 'Cambio de contraseña' },
                          { value: 'password_reset', label: 'Recuperación' },
                          { value: '2fa_enable', label: 'Activación 2FA' },
                          { value: '2fa_disable', label: 'Desactivación 2FA' },
                        ].map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => setChangesFilter(opt.value)}
                            className="px-3 py-1 rounded-full text-xs whitespace-nowrap transition-all"
                            style={{
                              color:
                                changesFilter === opt.value
                                  ? colors.primary
                                  : colors.textSecondary,
                              backgroundColor:
                                changesFilter === opt.value
                                  ? `${colors.primary}20`
                                  : 'transparent',
                              fontWeight: changesFilter === opt.value ? 600 : 400,
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {filteredChanges.length === 0 ? (
                        <div className="px-4 py-10 text-center">
                          <Shield
                            className="w-12 h-12 mx-auto mb-3 opacity-40"
                            style={{ color: colors.textSecondary }}
                          />
                          <p className="text-sm" style={{ color: colors.textSecondary }}>
                            No hay cambios de seguridad registrados
                          </p>
                        </div>
                      ) : (
                        filteredChanges.map((change) => (
                          <div
                            key={change.id}
                            className="flex items-center gap-3 px-4 py-3 border-b last:border-b-0"
                            style={{ borderColor: colors.border }}
                          >
                            <div
                              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${colors.warning}15` }}
                            >
                              <Key className="w-4 h-4" style={{ color: colors.warning }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium" style={{ color: colors.text }}>
                                  {getChangeTypeLabel(change.change_type)}
                                </p>
                                {change.status === 'success' ? (
                                  <CheckCircle className="w-3.5 h-3.5" style={{ color: colors.success }} />
                                ) : (
                                  <XCircle className="w-3.5 h-3.5" style={{ color: colors.error }} />
                                )}
                              </div>
                              <p className="text-xs" style={{ color: colors.textSecondary }}>
                                IP: {change.ip_address || 'IP desconocida'} •{' '}
                                {new Date(change.created_at).toLocaleString()}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {securityChanges.length > 0 && lastChangeTimeAgo && (
                      <div
                        className="rounded-xl p-3 flex items-center gap-3"
                        style={{
                          backgroundColor: `${colors.warning}10`,
                          border: `1px solid ${colors.warning}30`,
                        }}
                      >
                        <AlertTriangle
                          className="w-5 h-5 shrink-0"
                          style={{ color: colors.warning }}
                        />
                        <div>
                          <p className="text-sm font-medium" style={{ color: colors.warning }}>
                            Cambio reciente detectado
                          </p>
                          <p className="text-xs" style={{ color: colors.textSecondary }}>
                            Hubo un cambio de seguridad {lastChangeTimeAgo}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ============ 6. PELIGRO ============ */}
                {activeTab === 'danger' && (
                  <div className="space-y-4">
                    <div
                      className="rounded-xl p-5 text-center"
                      style={{
                        backgroundColor: `${colors.error}10`,
                        border: `1px solid ${colors.error}30`,
                      }}
                    >
                      <ShieldAlert
                        className="w-12 h-12 mx-auto mb-3"
                        style={{ color: colors.error }}
                      />
                      <p className="text-sm font-semibold mb-1" style={{ color: colors.error }}>
                        ¡Cuidado! Acciones irreversibles
                      </p>
                      <p className="text-xs" style={{ color: colors.textSecondary }}>
                        Las siguientes acciones son permanentes y cierran tus sesiones activas
                      </p>
                    </div>

                    <div
                      className="rounded-xl overflow-hidden"
                      style={{
                        backgroundColor: `${colors.surface}cc`,
                        border: `1px solid ${colors.error}30`,
                      }}
                    >
                      <div className="px-4 py-3 border-b" style={{ borderColor: colors.border }}>
                        <p
                          className="text-xs font-semibold flex items-center gap-1.5"
                          style={{ color: colors.error }}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          ZONA PELIGROSA
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowRevokeAllModal(true)}
                        disabled={revokingAll}
                        className="w-full flex items-center gap-3 px-4 py-4 hover:bg-white/5 transition-colors disabled:opacity-50"
                      >
                        <div
                          className="w-10 h-10 rounded-lg flex items-center justify-center"
                          style={{ backgroundColor: `${colors.error}20` }}
                        >
                          <LogOut className="w-5 h-5" style={{ color: colors.error }} />
                        </div>
                        <div className="flex-1 text-left">
                          <p className="font-medium" style={{ color: colors.error }}>
                            Cerrar sesión en todos los dispositivos
                          </p>
                          <p className="text-xs mt-0.5" style={{ color: colors.textSecondary }}>
                            Revoca todas tus sesiones activas y limpia el historial
                          </p>
                        </div>
                        <ChevronRight className="w-5 h-5" style={{ color: colors.textSecondary }} />
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* Modal confirmar cerrar todas las sesiones */}
      <AnimatePresence>
        {showRevokeAllModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => !revokingAll && setShowRevokeAllModal(false)}
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden"
              style={{
                background: `linear-gradient(135deg, ${colors.surface}ee, ${colors.surfaceElevated}cc)`,
                border: `1px solid ${colors.warning}35`,
                backdropFilter: 'blur(20px)',
              }}
            >
              <div className="p-6 text-center">
                <div
                  className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: `${colors.warning}20` }}
                >
                  <AlertTriangle className="w-8 h-8" style={{ color: colors.warning }} />
                </div>
                <h2 className="text-xl font-bold mb-2" style={{ color: colors.text }}>
                  Cerrar todas las sesiones
                </h2>
                <p className="text-sm mb-6" style={{ color: colors.textSecondary }}>
                  Esta acción cerrará tu sesión en <strong>{sessions.length}</strong> dispositivo
                  {sessions.length !== 1 ? 's' : ''} y limpiará el historial. Serás redirigido al
                  inicio de sesión.
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowRevokeAllModal(false)}
                    className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors hover:bg-white/5"
                    style={{
                      border: `1px solid ${colors.border}`,
                      color: colors.textSecondary,
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleRevokeAll}
                    disabled={revokingAll}
                    className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
                    style={{
                      backgroundColor: `${colors.warning}25`,
                      color: colors.warning,
                      border: `1px solid ${colors.warning}40`,
                    }}
                  >
                    {revokingAll ? 'Cerrando...' : 'Cerrar todas'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal configurar 2FA */}
      <AnimatePresence>
        {show2FASetup && (
          <TwoFactorSetup
            onComplete={async () => {
              setShow2FASetup(false);
              showNotice('success', '2FA activado correctamente');
              await loadAll();
            }}
            onCancel={() => setShow2FASetup(false)}
          />
        )}
      </AnimatePresence>

      {/* Modal confirmar desactivar 2FA */}
      <AnimatePresence>
        {showDisable2FAConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => !busy2FA && setShowDisable2FAConfirm(false)}
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative rounded-2xl w-full max-w-sm shadow-2xl p-6 text-center"
              style={{
                background: `linear-gradient(135deg, ${colors.surface}ee, ${colors.surfaceElevated}cc)`,
                border: `1px solid ${colors.error}35`,
                backdropFilter: 'blur(20px)',
              }}
            >
              <AlertTriangle className="w-10 h-10 mx-auto mb-3" style={{ color: colors.error }} />
              <h3 className="text-lg font-bold mb-2" style={{ color: colors.text }}>
                Desactivar 2FA
              </h3>
              <p className="text-xs mb-6" style={{ color: colors.textSecondary }}>
                Tu cuenta quedará menos protegida al desactivar el doble factor.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowDisable2FAConfirm(false)}
                  disabled={busy2FA}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium"
                  style={{ border: `1px solid ${colors.border}`, color: colors.textSecondary }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleDisable2FA}
                  disabled={busy2FA}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
                  style={{
                    backgroundColor: `${colors.error}20`,
                    color: colors.error,
                    border: `1px solid ${colors.error}40`,
                  }}
                >
                  {busy2FA ? 'Desactivando...' : 'Desactivar'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}