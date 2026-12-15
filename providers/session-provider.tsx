"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";

interface SessionUser {
  id: string;
  email: string;
  username?: string | null;
  displayName?: string | null;
  avatarSeed?: string | null;
  emailVerified: boolean;
}

interface SessionContextValue {
  user: SessionUser | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

interface SessionProviderProps {
  children: ReactNode;
  initialUser?: SessionUser | null;
}

export function SessionProvider({
  children,
  initialUser = null,
}: SessionProviderProps) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [isLoading, setIsLoading] = useState(!initialUser);

  // Only sets state inside promise callbacks, so it is safe to call from an effect.
  const loadSession = () =>
    fetch("/api/auth/session")
      .then(async (response) => {
        if (!response.ok) return null;
        const data = await response.json();
        return (data.user as SessionUser | undefined) || null;
      })
      .catch(() => null)
      .then((nextUser) => {
        setUser(nextUser);
        setIsLoading(false);
      });

  const refresh = async () => {
    setIsLoading(true);
    await loadSession();
  };

  useEffect(() => {
    // isLoading is initialised to true when there is no initialUser.
    if (!initialUser) {
      loadSession();
    }
  }, [initialUser]);

  return (
    <SessionContext.Provider value={{ user, isLoading, refresh }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return context;
}
