'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { IUserProfile, RegisterCustomerInput, SystemRoleEnum, StaffRoleEnum } from '@reservas/shared';
import { useSnackbar } from 'notistack';
import { isFloorStaffRole } from '@/lib/role-utils';

interface AuthActionResult {
  success: boolean;
  user?: IUserProfile;
  error?: string;
  code?: string;
}

interface AuthContextType {
  user: IUserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isSuperadmin: boolean;
  isRestaurantAdmin: boolean;
  isHostess: boolean;
  isFloorStaff: boolean;
  activeRestaurantId?: string;
  activeRestaurantName?: string;
  login: (email: string, password: string) => Promise<AuthActionResult>;
  registerUser: (data: RegisterCustomerInput) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { enqueueSnackbar } = useSnackbar();
  const [user, setUser] = useState<IUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/auth/me', {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (res.ok) {
        const data = (await res.json()) as { user: IUserProfile | null };
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const isSuperadmin = useMemo(
    () => user?.systemRole === SystemRoleEnum.SUPERADMIN,
    [user]
  );

  const activeStaffAssignment = useMemo(
    () => user?.staffAssignments?.find((a) => a.isActive) || user?.staffAssignments?.[0],
    [user]
  );

  const isRestaurantAdmin = useMemo(
    () =>
      isSuperadmin ||
      Boolean(
        user?.staffAssignments?.some(
          (a) => a.staffRole === StaffRoleEnum.RESTAURANT_ADMIN && a.isActive
        )
      ),
    [user, isSuperadmin]
  );

  const isHostess = useMemo(
    () =>
      Boolean(
        user?.staffAssignments?.some(
          (a) => a.staffRole === StaffRoleEnum.HOSTESS && a.isActive
        )
      ),
    [user]
  );

  const isFloorStaff = useMemo(
    () =>
      Boolean(
        user?.staffAssignments?.some((a) => a.isActive && isFloorStaffRole(a.staffRole))
      ),
    [user]
  );

  const activeRestaurantId = activeStaffAssignment?.restaurantId;
  const activeRestaurantName = activeStaffAssignment?.restaurantName;

  const login = async (email: string, password: string): Promise<AuthActionResult> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        user?: IUserProfile;
        message?: string;
      };

      if (!res.ok || !data.user) {
        return { success: false, error: data.message || 'Error al iniciar sesión' };
      }

      setUser(data.user);
      return { success: true, user: data.user };
    } catch {
      return { success: false, error: 'No se pudo conectar con el servidor de autenticación' };
    }
  };

  const registerUser = async (payload: RegisterCustomerInput): Promise<AuthActionResult> => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: payload.fullName,
          email: payload.email,
          phone: payload.phone || null,
          password: payload.password,
        }),
      });

      const resData = (await res.json().catch(() => ({}))) as {
        user?: IUserProfile;
        message?: string;
        code?: string;
      };

      if (!res.ok || !resData.user) {
        return {
          success: false,
          error: resData.message || 'Error al completar el registro',
          code: resData.code,
        };
      }

      setUser(resData.user);
      return { success: true, user: resData.user };
    } catch {
      return { success: false, error: 'No se pudo comunicar con el servicio de registro' };
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      enqueueSnackbar('Sesión cerrada correctamente', { variant: 'success' });
      router.push('/login');
      router.refresh();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        isSuperadmin,
        isRestaurantAdmin,
        isHostess,
        isFloorStaff,
        activeRestaurantId,
        activeRestaurantName,
        login,
        registerUser,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return context;
}
