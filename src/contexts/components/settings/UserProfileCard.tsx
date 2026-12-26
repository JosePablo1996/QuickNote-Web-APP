// src/contexts/components/settings/UserProfileCard.tsx
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, BadgeCheck, Edit, ShieldCheck, Crown } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useTheme } from '../../../hooks/useTheme';

interface UserProfileCardProps {
  onEditProfile?: () => void;
  showEditButton?: boolean;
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

const UserProfileCard: React.FC<UserProfileCardProps> = ({
  onEditProfile,
  showEditButton = false,
}) => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [avatarError, setAvatarError] = useState(false);

  const metaUser = (user || {}) as AuthUserWithMeta;

  const fullName = metaUser.name || metaUser.email?.split('@')[0] || 'Usuario';
  const email = metaUser.email || '';
  const avatarUrl = metaUser.avatar || '';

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
      Boolean(email)
  );

  const getInitials = (name?: string) => {
    if (!name || name === 'Usuario') return '?';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

  const getAvatarColor = (name?: string) => {
    const colors = [
      'from-purple-500 to-indigo-500',
      'from-violet-500 to-purple-500',
      'from-blue-500 to-indigo-500',
      'from-fuchsia-500 to-purple-500',
      'from-amber-500 to-orange-500',
      'from-emerald-500 to-teal-500',
    ];
    const index = (name || 'user')
      .split('')
      .reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return colors[Math.abs(index) % colors.length];
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative group mb-6"
    >
      <div className="absolute -inset-0.5 bg-gradient-to-r from-purple-500 via-indigo-500 to-blue-500 rounded-2xl blur opacity-30 group-hover:opacity-50 transition duration-300" />

      <div
        className={`relative rounded-2xl p-6 md:p-8 ${
          isDarkMode
            ? 'bg-gradient-to-br from-gray-800/95 to-gray-900/95'
            : 'bg-gradient-to-br from-white/95 to-gray-50/95'
        } backdrop-blur-lg border-2 border-white/20 dark:border-gray-700/30`}
      >
        {/* Contenido centrado */}
        <div className="flex flex-col items-center text-center">
          {/* Avatar cuadrado con esquinas redondeadas + badges en esquinas inferiores */}
          <div className="relative mb-4">
            <div className="absolute -inset-1 bg-gradient-to-r from-purple-400 to-indigo-400 rounded-2xl blur-md opacity-60" />

            <motion.div
              whileHover={{ scale: 1.05 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              className={`relative w-24 h-24 rounded-2xl bg-gradient-to-br ${getAvatarColor(
                fullName
              )} flex items-center justify-center border-4 border-white dark:border-gray-800 shadow-xl overflow-hidden`}
            >
              {avatarUrl && !avatarError ? (
                <img
                  src={avatarUrl}
                  alt={fullName}
                  className="w-full h-full object-cover"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <span className="text-3xl font-bold text-white">
                  {getInitials(fullName)}
                </span>
              )}
            </motion.div>

            {/* Badge de Verificado en esquina inferior izquierda */}
            {isVerified && (
              <div
                className="absolute -bottom-1 -left-1 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full p-1 shadow-md border-2 border-white dark:border-gray-900"
                title="Cuenta verificada"
                aria-label="Cuenta verificada"
              >
                <BadgeCheck className="w-3.5 h-3.5 text-white" />
              </div>
            )}

            {/* Badge de Admin en esquina inferior derecha */}
            {isAdmin && (
              <div
                className="absolute -bottom-1 -right-1 bg-gradient-to-r from-amber-500 to-orange-500 rounded-full p-1 shadow-md border-2 border-white dark:border-gray-900"
                title="Administrador"
                aria-label="Administrador"
              >
                <Crown className="w-3.5 h-3.5 text-white" />
              </div>
            )}

            {/* Botón editar en esquina superior derecha */}
            {showEditButton && onEditProfile && (
              <button
                type="button"
                onClick={onEditProfile}
                className="absolute -top-1.5 -right-1.5 bg-white dark:bg-gray-700 rounded-full p-1.5 shadow-lg hover:scale-110 transition-transform border border-gray-200 dark:border-gray-600"
                aria-label="Editar perfil"
                title="Editar perfil"
              >
                <Edit className="w-3.5 h-3.5 text-gray-600 dark:text-gray-300" />
              </button>
            )}
          </div>

          {/* Nombre del usuario + insignia azul */}
          <div className="flex items-center justify-center gap-1.5">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              {fullName}
            </h2>
            {isVerified && (
              <BadgeCheck
                className="w-4 h-4 text-blue-500 shrink-0"
                aria-label="Verificado"
              />
            )}
          </div>

          {/* Email */}
          <div className="flex items-center justify-center gap-2 mt-1">
            <Mail className="w-4 h-4 text-gray-400" />
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {email || 'Sin correo'}
            </span>
          </div>

          {/* Badges de estado */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
            {isVerified && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-500/15 rounded-full border border-blue-500/30">
                <BadgeCheck className="w-3.5 h-3.5 text-blue-500" />
                <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                  Cuenta verificada
                </span>
              </div>
            )}

            {isAdmin && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/15 rounded-full border border-amber-500/30">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  Admin
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default UserProfileCard;