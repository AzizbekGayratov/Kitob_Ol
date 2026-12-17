import { createContext, useCallback, useContext, useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, tokens } from "@/api/client";
import type { Me } from "@/api/types";

type Ctx = {
  user: Me | null;
  loading: boolean;
  signIn: (t: { accessToken: string; refreshToken: string }) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => (tokens.get() ? api.get<Me>("/me").then((r) => r.data) : null),
    retry: false,
    staleTime: 5 * 60_000,
  });

  const signOut = useCallback(() => {
    tokens.clear();
    qc.setQueryData(["me"], null);
    qc.removeQueries({ queryKey: ["loans"] });
    qc.removeQueries({ queryKey: ["favourites"] });
    qc.invalidateQueries();
  }, [qc]);

  useEffect(() => {
    const onOut = () => qc.setQueryData(["me"], null);
    window.addEventListener("kitobol:signed-out", onOut);
    return () => window.removeEventListener("kitobol:signed-out", onOut);
  }, [qc]);

  const signIn = async (t: { accessToken: string; refreshToken: string }) => {
    tokens.set(t);
    await qc.invalidateQueries();
  };

  return (
    <AuthContext.Provider value={{ user: me.data ?? null, loading: me.isLoading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
