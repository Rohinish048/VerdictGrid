import { createContext, useContext, useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';

const AuthContext = createContext(null);

export const TOKEN_KEY = 'verdictgrid_auth_token';
const USER_KEY = 'verdictgrid_auth_user';

const USER_SCOPED_STORAGE_KEYS = [
  'verdictgrid_completed_cases',
  'verdictgrid_active_case_id',
  'verdictgrid_active_case_idea',
  'verdictgrid_warroom_messages',
  'verdictgrid_warroom_prepared',
  'verdictgrid_compare_deal_a',
  'verdictgrid_compare_deal_b',
];

function clearUserScopedCache() {
  try {
    USER_SCOPED_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
    // Also remove per-user cached deal lists (verdictgrid_completed_cases_<userId>)
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && key.startsWith('verdictgrid_completed_cases_')) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // ignore storage errors
  }
}

function readCachedUser() {
  try {
    const saved = localStorage.getItem(USER_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children, googleEnabled = false }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || null);
  const [user, setUser] = useState(readCachedUser);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Optimistic load: only block with a spinner if we have a token but NO cached user
  const [isLoading, setIsLoading] = useState(() => {
    const hasToken = !!localStorage.getItem(TOKEN_KEY);
    const hasUser = !!readCachedUser();
    return hasToken && !hasUser;
  });

  // Synchronize state with localStorage
  const setSession = (newToken, newUser) => {
    const prevUserId = user?._id || user?.id || null;
    const nextUserId = newUser?._id || newUser?.id || null;

    // Clear previous account's cached deals whenever logging out or switching users
    if (!newToken || !newUser || (prevUserId && nextUserId && String(prevUserId) !== String(nextUserId))) {
      clearUserScopedCache();
    }

    setToken(newToken);
    setUser(newUser);
    if (newToken) {
      localStorage.setItem(TOKEN_KEY, newToken);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
    if (newUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    } else {
      localStorage.removeItem(USER_KEY);
    }
  };

  // Update current user object (and optional refreshed token)
  const updateUser = (updatedUser, newToken = null) => {
    if (!updatedUser) return;
    setUser(updatedUser);
    localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
    if (newToken) {
      setToken(newToken);
      localStorage.setItem(TOKEN_KEY, newToken);
    }
  };

  // Verify active JWT token with backend silently in the background on mount
  useEffect(() => {
    let isMounted = true;
    const savedToken = localStorage.getItem(TOKEN_KEY);
    if (!savedToken) {
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${savedToken}`,
      },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!isMounted) return;
        // Only clear session if the server explicitly rejects the token
        if (res.status === 401 || res.status === 403) {
          setSession(null, null);
          return;
        }
        if (!res.ok) {
          return;
        }
        const data = await res.json();
        if (data?.user) {
          setUser(data.user);
          localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        }
      })
      .catch((err) => {
        if (err.name === 'AbortError') {
          console.warn('[AuthContext] Session check timed out; keeping cached session.');
        } else {
          console.warn('[AuthContext] Verification offline:', err.message);
        }
      })
      .finally(() => {
        clearTimeout(timeoutId);
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  // Sign In with Email & Password
  const login = async (email, password) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed. Check credentials.');
      }

      setSession(data.token, data.user);
      setIsAuthModalOpen(false);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  // Register New Account
  const register = async ({ name, email, password, organization, role }) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, organization, role }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Registration failed.');
      }

      setSession(data.token, data.user);
      setIsAuthModalOpen(false);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  // Sign In / Sign Up with Google OAuth credential
  const loginWithGoogleCredential = async (credentialResponse) => {
    try {
      const credential = credentialResponse.credential;
      if (!credential) throw new Error('Missing Google credential token.');

      const res = await fetch(`${API_BASE_URL}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Google authentication failed on server.');
      }

      setSession(data.token, data.user);
      setIsAuthModalOpen(false);
      return { success: true, user: data.user };
    } catch (err) {
      console.error('Google Sign-In Error:', err);
      return { success: false, error: err.message };
    }
  };

  // Logout
  const logout = () => {
    setSession(null, null);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: !!token && !!user,
        isLoading,
        isAuthModalOpen,
        googleEnabled,
        openAuthModal: () => setIsAuthModalOpen(true),
        closeAuthModal: () => setIsAuthModalOpen(false),
        login,
        register,
        loginWithGoogleCredential,
        updateUser,
        logout,
      }}
    >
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