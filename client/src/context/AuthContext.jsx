import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('staynight_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => {
    return localStorage.getItem('staynight_access_token') || localStorage.getItem('staynight_token') || null;
  });
  const [loading, setLoading] = useState(true);

  // Validate existing token or silently refresh with backend on mount
  useEffect(() => {
    const initAuth = async () => {
      const savedToken = localStorage.getItem('staynight_access_token') || localStorage.getItem('staynight_token');
      const savedRefreshToken = localStorage.getItem('staynight_refresh_token');

      if (savedToken || savedRefreshToken) {
        try {
          const res = await authService.getMe();
          if (res.success && res.user) {
            setUser(res.user);
            localStorage.setItem('staynight_user', JSON.stringify(res.user));
          }
        } catch {
          // If getMe failed and silent refresh couldn't restore session
          logout();
        }
      }
      setLoading(false);
    };

    // Listen for global auth expiration events from Axios interceptor
    const handleAuthExpired = () => {
      setUser(null);
      setToken(null);
    };

    window.addEventListener('staynight_auth_expired', handleAuthExpired);
    initAuth();

    return () => {
      window.removeEventListener('staynight_auth_expired', handleAuthExpired);
    };
  }, []);

  const login = async (credentials) => {
    const res = await authService.login(credentials);
    if (res.success) {
      const accessToken = res.accessToken || res.token;
      const refreshToken = res.refreshToken;

      setToken(accessToken);
      setUser(res.user);

      localStorage.setItem('staynight_access_token', accessToken);
      localStorage.setItem('staynight_token', accessToken); // Backward compatibility
      if (refreshToken) {
        localStorage.setItem('staynight_refresh_token', refreshToken);
      }
      localStorage.setItem('staynight_user', JSON.stringify(res.user));
    }
    return res;
  };

  const register = async (userData) => {
    const res = await authService.register(userData);
    if (res.success) {
      const accessToken = res.accessToken || res.token;
      const refreshToken = res.refreshToken;

      setToken(accessToken);
      setUser(res.user);

      localStorage.setItem('staynight_access_token', accessToken);
      localStorage.setItem('staynight_token', accessToken);
      if (refreshToken) {
        localStorage.setItem('staynight_refresh_token', refreshToken);
      }
      localStorage.setItem('staynight_user', JSON.stringify(res.user));
    }
    return res;
  };

  const updateProfile = async (profileData) => {
    const res = await authService.updateProfile(profileData);
    if (res.success && res.user) {
      setUser(res.user);
      localStorage.setItem('staynight_user', JSON.stringify(res.user));
    }
    return res;
  };

  const changePassword = async (passwordData) => {
    return authService.changePassword(passwordData);
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('staynight_refresh_token');
    if (refreshToken) {
      try {
        await authService.logout(refreshToken);
      } catch {
        // Ignore network errors on logout
      }
    }

    setUser(null);
    setToken(null);
    localStorage.removeItem('staynight_access_token');
    localStorage.removeItem('staynight_token');
    localStorage.removeItem('staynight_refresh_token');
    localStorage.removeItem('staynight_user');
  };

  const value = {
    user,
    token,
    isAuthenticated: Boolean(user && token),
    isOwner: user?.role === 'owner',
    isCustomer: user?.role === 'customer',
    loading,
    login,
    register,
    updateProfile,
    changePassword,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
