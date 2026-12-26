// src/contexts/AuthProvider.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { User } from '../models/User';
import { supabase } from '../services/supabase';
import { createClient, Session } from '@supabase/supabase-js';
import { AuthContext, LoginResponse } from './AuthContext';
import { useToast } from '../hooks/useToast';

const supabaseAdmin = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY
);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isLoggingOutRef = useRef(false);
  const hasInitializedRef = useRef(false);
  const isLoadingTokenRef = useRef(false);
  const roleCacheRef = useRef<Map<string, 'admin' | 'user'>>(new Map());
  const imageUrlsCacheRef = useRef<Map<string, { avatar: string; banner: string }>>(new Map());

  const toast = useToast();

  const isDevelopment =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const getApiBaseUrl = (): string => {
    if (isDevelopment) return '';
    const url = import.meta.env.VITE_API_URL;
    if (!url) return 'https://quicknote-api-app-react.onrender.com';
    return url.replace(/\/api\/v1\/?$/, '');
  };

  const buildApiUrl = (path: string): string => {
    const baseUrl = getApiBaseUrl();
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    if (baseUrl === '') return normalizedPath;
    const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    return `${normalizedBase}${normalizedPath}`;
  };

  const decodeJWT = (token: string): any => {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload);
    } catch (err) {
      console.error('Error decodificando JWT:', err);
      return null;
    }
  };

  const normalizeRole = (rawRole?: string | null): 'admin' | 'user' => {
    const value = (rawRole || '').toLowerCase().trim();
    return ['admin', 'administrator', 'superadmin', 'owner'].includes(value) ? 'admin' : 'user';
  };

  const fetchUserRoleFromProfile = useCallback(
    async (userId: string, fallbackRole?: string | null): Promise<'admin' | 'user'> => {
      const cached = roleCacheRef.current.get(userId);
      if (cached) return cached;

      try {
        const { data, error: profileError } = await supabaseAdmin
          .from('profiles')
          .select('role')
          .eq('id', userId)
          .maybeSingle();

        if (!profileError && data?.role) {
          const normalized = normalizeRole(data.role);
          roleCacheRef.current.set(userId, normalized);
          return normalized;
        }
      } catch (err) {
        console.warn('No se pudo consultar role en profiles:', err);
      }

      const fallback = normalizeRole(fallbackRole);
      roleCacheRef.current.set(userId, fallback);
      return fallback;
    },
    []
  );

  const getUserImageUrls = useCallback(
    async (
      userId: string,
      email: string,
      existingAvatar?: string,
      existingBanner?: string
    ): Promise<{ avatar: string; banner: string }> => {
      const cached = imageUrlsCacheRef.current.get(userId);
      if (cached) return cached;

      const defaultAvatar =
        existingAvatar ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          (email || 'U').split('@')[0]
        )}&background=3B82F6&color=fff&size=200`;
      const defaultBanner =
        existingBanner ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          (email || 'U').split('@')[0]
        )}&background=8B5CF6&color=fff&size=400&length=2`;

      let avatarUrl = defaultAvatar;
      let bannerUrl = defaultBanner;

      try {
        const { data: avatarFiles, error: avatarError } = await supabaseAdmin.storage
          .from('avatars')
          .list(userId, { limit: 1, sortBy: { column: 'created_at', order: 'desc' } });

        if (!avatarError && avatarFiles && avatarFiles.length > 0) {
          const {
            data: { publicUrl },
          } = supabaseAdmin.storage
            .from('avatars')
            .getPublicUrl(`${userId}/${avatarFiles[0].name}`);
          avatarUrl = publicUrl;
        }

        const { data: bannerFiles, error: bannerError } = await supabaseAdmin.storage
          .from('banners')
          .list(userId, { limit: 1, sortBy: { column: 'created_at', order: 'desc' } });

        if (!bannerError && bannerFiles && bannerFiles.length > 0) {
          const {
            data: { publicUrl },
          } = supabaseAdmin.storage
            .from('banners')
            .getPublicUrl(`${userId}/${bannerFiles[0].name}`);
          bannerUrl = publicUrl;
        }
      } catch (err) {
        console.error('Error obteniendo imagenes de buckets:', err);
      }

      const result = { avatar: avatarUrl, banner: bannerUrl };
      imageUrlsCacheRef.current.set(userId, result);
      return result;
    },
    []
  );

  const clearSessionData = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user');
    localStorage.removeItem('refresh_token');
    sessionStorage.removeItem('temp_2fa_token');
    sessionStorage.removeItem('temp_user_email');
    sessionStorage.removeItem('temp_user_name');
    sessionStorage.removeItem('2fa_user_data');
    sessionStorage.removeItem('login_in_progress');
    roleCacheRef.current.clear();
    imageUrlsCacheRef.current.clear();
  };

  const loadUserFromToken = useCallback(
    async (token: string): Promise<boolean> => {
      if (isLoggingOutRef.current || isLoadingTokenRef.current) return false;
      isLoadingTokenRef.current = true;

      try {
        const payload = decodeJWT(token);
        const userId = payload?.userId || payload?.sub;
        if (!userId) return false;

        const storedRaw = localStorage.getItem('user');
        let storedUser: Partial<User> | null = null;
        if (storedRaw) {
          try {
            storedUser = JSON.parse(storedRaw);
          } catch {
            storedUser = null;
          }
        }

        const role = await fetchUserRoleFromProfile(
          userId,
          storedUser?.role || payload?.user_metadata?.role
        );
        const { avatar, banner } = await getUserImageUrls(
          userId,
          payload?.email || storedUser?.email || 'usuario',
          storedUser?.avatar,
          storedUser?.banner
        );

        const appUser: User = {
          id: userId,
          email: payload?.email || storedUser?.email || 'usuario@email.com',
          name:
            storedUser?.name ||
            payload?.user_metadata?.full_name ||
            (payload?.email || 'Usuario').split('@')[0],
          avatar,
          banner,
          role: role as User['role'],
          created_at: storedUser?.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
          is_active: true,
          settings: storedUser?.settings || {
            theme: 'system',
            language: 'es',
            notifications: true,
            default_note_color: '#3B82F6',
            auto_save: true,
            default_view: 'grid',
            sort_by: 'created_at',
            sort_order: 'desc',
          },
        };

        if (!isLoggingOutRef.current) {
          setUser(appUser);
          localStorage.setItem('user', JSON.stringify(appUser));
          localStorage.setItem('auth_token', token);
        }
        return true;
      } catch (err) {
        console.error('Error cargando usuario desde token:', err);
        return false;
      } finally {
        isLoadingTokenRef.current = false;
      }
    },
    [fetchUserRoleFromProfile, getUserImageUrls]
  );

  const mapSupabaseUserToAppUser = useCallback(
    async (supabaseUser: any): Promise<User> => {
      const role = await fetchUserRoleFromProfile(
        supabaseUser.id,
        supabaseUser.user_metadata?.role
      );
      const { avatar, banner } = await getUserImageUrls(
        supabaseUser.id,
        supabaseUser.email || '',
        supabaseUser.user_metadata?.avatar_url
      );

      return {
        id: supabaseUser.id,
        email: supabaseUser.email || '',
        name:
          supabaseUser.user_metadata?.full_name ||
          supabaseUser.email?.split('@')[0] ||
          '',
        avatar,
        banner,
        role: role as User['role'],
        created_at: supabaseUser.created_at,
        updated_at: supabaseUser.updated_at,
        is_active: true,
        settings: {
          theme: 'system',
          language: 'es',
          notifications: true,
          default_note_color: '#3B82F6',
          auto_save: true,
          default_view: 'grid',
          sort_by: 'created_at',
          sort_order: 'desc',
        },
      };
    },
    [fetchUserRoleFromProfile, getUserImageUrls]
  );

  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    isLoggingOutRef.current = false;

    let mounted = true;

    const initAuth = async () => {
      const token = localStorage.getItem('auth_token');
      const storedUser = localStorage.getItem('user');

      if (storedUser && mounted) {
        try {
          setUser(JSON.parse(storedUser));
        } catch {
          clearSessionData();
        }
      }

      if (token && !isLoggingOutRef.current) {
        await loadUserFromToken(token);
      }

      try {
        const {
          data: { session: currentSession },
        } = await supabase.auth.getSession();

        if (!mounted || isLoggingOutRef.current) return;
        setSession(currentSession);

        const activeToken = localStorage.getItem('auth_token');
        const temp2faToken = sessionStorage.getItem('temp_2fa_token');

        if (currentSession?.user && !activeToken && !temp2faToken) {
          const appUser = await mapSupabaseUserToAppUser(currentSession.user);
          if (!mounted || isLoggingOutRef.current) return;
          setUser(appUser);
          localStorage.setItem('user', JSON.stringify(appUser));
          if (currentSession.access_token) {
            localStorage.setItem('auth_token', currentSession.access_token);
          }
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted || isLoggingOutRef.current) return;

      setSession(nextSession);
      const token = localStorage.getItem('auth_token');
      const temp2faToken = sessionStorage.getItem('temp_2fa_token');

      if (temp2faToken) return;

      if (event === 'SIGNED_OUT') {
        setUser(null);
        clearSessionData();
        return;
      }

      if (!token && nextSession?.user) {
        const appUser = await mapSupabaseUserToAppUser(nextSession.user);
        if (!mounted || isLoggingOutRef.current) return;
        setUser(appUser);
        localStorage.setItem('user', JSON.stringify(appUser));
        if (nextSession.access_token) {
          localStorage.setItem('auth_token', nextSession.access_token);
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserFromToken, mapSupabaseUserToAppUser]);

  const login = async (email: string, password: string): Promise<LoginResponse> => {
    isLoggingOutRef.current = false;
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(buildApiUrl('/api/v1/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Error al iniciar sesión');
      }

      const loginData = await response.json();

      if (loginData.requires_2fa === true) {
        return {
          success: true,
          requires2FA: true,
          tempToken: loginData.temp_token || loginData.user_id || '',
          message: loginData.message || 'Se requiere verificación 2FA',
          user: loginData.user || null,
        };
      }

      if (loginData.access_token) {
        localStorage.setItem('auth_token', loginData.access_token);
        if (loginData.refresh_token) {
          localStorage.setItem('refresh_token', loginData.refresh_token);
        }

        if (loginData.user) {
          const { avatar, banner } = await getUserImageUrls(
            loginData.user.id,
            loginData.user.email || email,
            loginData.user.avatar,
            loginData.user.banner
          );
          const role = await fetchUserRoleFromProfile(loginData.user.id, loginData.user.role);

          const appUser: User = {
            id: loginData.user.id,
            email: loginData.user.email || email,
            name: loginData.user.full_name || loginData.user.username || email.split('@')[0],
            avatar,
            banner,
            role: role as User['role'],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            is_active: true,
            settings: {
              theme: 'system',
              language: 'es',
              notifications: true,
              default_note_color: '#3B82F6',
              auto_save: true,
              default_view: 'grid',
              sort_by: 'created_at',
              sort_order: 'desc',
            },
          };

          setUser(appUser);
          localStorage.setItem('user', JSON.stringify(appUser));
        }

        toast.success('¡Bienvenido de vuelta!');
        return {
          success: true,
          requires2FA: false,
          access_token: loginData.access_token,
          user: loginData.user,
        };
      }

      throw new Error('Respuesta inesperada del servidor');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al iniciar sesion';
      setError(message);
      toast.error(message);
      return { success: false, requires2FA: false };
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithToken = async (token: string): Promise<boolean> => {
    isLoggingOutRef.current = false;
    setIsLoading(true);
    setError(null);

    try {
      if (!token) throw new Error('Token vacio');
      localStorage.setItem('auth_token', token);
      const ok = await loadUserFromToken(token);
      if (!ok) {
        clearSessionData();
        throw new Error('No se pudo cargar el usuario desde el token');
      }
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al iniciar sesion con token';
      setError(message);
      toast.error(message);
      clearSessionData();
      setUser(null);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithPasskey = async (email: string, credential: any): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(buildApiUrl('/api/v1/passkeys/login/complete'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, credential }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Error en autenticacion con passkey');
      }
      const data = await response.json();
      if (data.access_token) {
        localStorage.setItem('auth_token', data.access_token);
        if (data.user) localStorage.setItem('user', JSON.stringify(data.user));
        const ok = await loginWithToken(data.access_token);
        if (ok) {
          toast.success('Autenticacion biometrica exitosa!');
          return true;
        }
      }
      throw new Error('No se pudo completar la autenticacion');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error en autenticacion biometrica';
      setError(message);
      toast.error(message);
      clearSessionData();
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email: string, password: string, name: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const { error: signUpErr } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name } },
      });
      if (signUpErr) throw signUpErr;
      toast.success('Registro exitoso! Revisa tu correo para confirmar la cuenta.');
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al registrarse';
      setError(message);
      toast.error(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const registerWithPasskey = async (email: string, name: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const {
        data: { users },
        error: userError,
      } = await supabaseAdmin.auth.admin.listUsers();
      if (userError) throw userError;

      let userId: string;
      const existingUser = users.find((u: any) => u.email === email);
      if (!existingUser) {
        const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: { full_name: name },
        });
        if (createError || !newUser.user) throw createError || new Error('No se pudo crear usuario');
        userId = newUser.user.id;
      } else {
        userId = existingUser.id;
      }

      const response = await fetch(buildApiUrl('/api/v1/passkeys/register/complete'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, userId }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Error en registro de passkey');
      }
      toast.success('Passkey registrada exitosamente!');
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al registrar passkey';
      setError(message);
      toast.error(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const resetPassword = async (email: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetErr) throw resetErr;
      toast.success('Correo de recuperacion enviado. Revisa tu bandeja de entrada.');
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al enviar correo de recuperacion';
      setError(message);
      toast.error(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const updatePassword = async (newPassword: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) throw updateErr;
      toast.success('Contrasena actualizada correctamente');
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al actualizar contrasena';
      setError(message);
      toast.error(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('auth_token');
      if (!token) throw new Error('No hay sesión activa');

      const response = await fetch(buildApiUrl('/api/v1/auth/change-password'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        if (data.requires_relogin) {
          clearSessionData();
          setUser(null);
          setSession(null);
        }
        toast.success(data.message || 'Contraseña actualizada correctamente');
        return {
          success: true,
          message: data.message || 'Contraseña actualizada correctamente',
          requires_relogin: Boolean(data.requires_relogin),
        };
      }

      const errorMsg =
        data.detail?.message || data.message || data.detail || 'Error al cambiar la contraseña';
      setError(errorMsg);
      toast.error(errorMsg);
      return { success: false, message: errorMsg, requires_relogin: false };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al cambiar la contraseña';
      setError(message);
      toast.error(message);
      return { success: false, message, requires_relogin: false };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async (): Promise<void> => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    setIsLoading(true);

    try {
      clearSessionData();
      setUser(null);
      setSession(null);

      try {
        await supabase.auth.signOut({ scope: 'local' });
      } catch (signOutErr) {
        console.warn('Aviso al cerrar sesión en Supabase Auth:', signOutErr);
      }

      toast.info('Sesión cerrada correctamente');
    } catch (err) {
      console.error('Error al cerrar sesión:', err);
      toast.error('Error al cerrar sesión');
    } finally {
      setIsLoading(false);
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
    }
  };

  const updateProfile = async (data: Partial<User>): Promise<boolean> => {
    if (!user) return false;
    setIsLoading(true);
    setError(null);
    try {
      const updatedUser = { ...user, ...data };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      if (data.avatar || data.banner) {
        imageUrlsCacheRef.current.set(user.id, {
          avatar: updatedUser.avatar || '',
          banner: updatedUser.banner || '',
        });
      }

      const updateData: Record<string, any> = {};
      if (data.name) updateData.full_name = data.name;
      if (data.avatar) updateData.avatar_url = data.avatar;
      if (data.banner) updateData.banner_url = data.banner;

      await supabase.auth.updateUser({ data: updateData });
      toast.success('Perfil actualizado correctamente');
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al actualizar perfil';
      setError(message);
      toast.error(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const uploadAvatar = async (file: File): Promise<string | null> => {
    if (!user) return null;
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/avatar-${Date.now()}.${fileExt}`;
      const { error: uploadErr } = await supabaseAdmin.storage
        .from('avatars')
        .upload(fileName, file, { cacheControl: '3600', upsert: true });
      if (uploadErr) throw uploadErr;
      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from('avatars').getPublicUrl(fileName);
      const updated = await updateProfile({ avatar: publicUrl });
      return updated ? publicUrl : null;
    } catch (err) {
      console.error('Error en uploadAvatar:', err);
      toast.error('Error al subir avatar');
      return null;
    }
  };

  const uploadBanner = async (file: File): Promise<string | null> => {
    if (!user) return null;
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/banner-${Date.now()}.${fileExt}`;
      const { error: uploadErr } = await supabaseAdmin.storage
        .from('banners')
        .upload(fileName, file, { cacheControl: '3600', upsert: true });
      if (uploadErr) throw uploadErr;
      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from('banners').getPublicUrl(fileName);
      const updated = await updateProfile({ banner: publicUrl });
      return updated ? publicUrl : null;
    } catch (err) {
      console.error('Error en uploadBanner:', err);
      toast.error('Error al subir banner');
      return null;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        error,
        login,
        loginWithPasskey,
        register,
        registerWithPasskey,
        logout,
        updateProfile,
        uploadAvatar,
        uploadBanner,
        isAuthenticated: !!user,
        resetPassword,
        updatePassword,
        changePassword,
        loginWithToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};