import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getMe, login, logout } from "./api.functions";
import { db } from "./db";

export type Category = string;
export type Role = "admin" | "coach" | "guardian";

export interface Profile {
  id: string;
  full_name: string;
  username: string;
  categories: Category[];
  active: boolean;
  role: Role;
}

interface AuthState {
  session: { user: { id: string } } | null;
  profile: Profile | null;
  isAdmin: boolean;
  isCoach: boolean;
  isGuardian: boolean;
  loading: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const refresh = useCallback(async () => {
    try {
      setProfile(((await getMe()) as Profile | null) ?? null);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => void refresh(), [refresh]);

  const signIn = async (username: string, password: string) => {
    const { error } = await login({ data: { username, password } });
    if (error) throw new Error(error);
    queryClient.clear();
    await refresh();
  };
  const signOut = async () => {
    await logout();
    queryClient.clear();
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session: profile ? { user: { id: profile.id } } : null,
        profile,
        isAdmin: profile?.role === "admin",
        isCoach: profile?.role === "coach",
        isGuardian: profile?.role === "guardian",
        loading,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

/** Categorias cadastradas pela coordenação, na ordem definida no QTS. */
export function useCategories(): Category[] {
  const { data } = useQuery({
    queryKey: ["category-names"],
    queryFn: async () => {
      const { data } = await db.from("categories").select("name, sort_order").order("sort_order");
      return ((data ?? []) as { name: string }[]).map((c) => c.name).reverse();
    },
  });
  return data ?? [];
}
