export interface User {
  id: string;
  name: string;
  phone: string;
  role: 'volunteer' | 'ngo';
  organization_name?: string;
  is_available?: boolean;
  current_lat?: number;
  current_lng?: number;
}

export interface Session {
  user: User;
  token: string;
}

const SESSION_KEY = 'resq_session';

export const saveSession = (session: Session): void => {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

export const getSession = (): Session | null => {
  const stored = localStorage.getItem(SESSION_KEY);
  if (!stored) return null;
  
  try {
    const session = JSON.parse(stored) as Session;
    // Check if token is expired
    const tokenData = JSON.parse(atob(session.token));
    if (tokenData.exp < Date.now()) {
      clearSession();
      return null;
    }
    return session;
  } catch {
    clearSession();
    return null;
  }
};

export const clearSession = (): void => {
  localStorage.removeItem(SESSION_KEY);
};

export const isAuthenticated = (): boolean => {
  return getSession() !== null;
};

export const getUserRole = (): 'volunteer' | 'ngo' | null => {
  const session = getSession();
  return session?.user.role || null;
};
