import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { AuthContext, type AuthContextValue } from "./useAuth";
import { getSupabase } from "@/lib/account/supabaseClient";

const GUEST_KEY = "invested.guest.v1";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [guest, setGuest] = useState<boolean>(() => { try { return localStorage.getItem(GUEST_KEY) === "1"; } catch { return false; } });
  const enterGuest = () => { try { localStorage.setItem(GUEST_KEY, "1"); } catch { /* private mode */ } setGuest(true); };
  const exitGuest = () => { try { localStorage.removeItem(GUEST_KEY); } catch { /* ignore */ } setGuest(false); };
  useEffect(() => {
    const supabase = getSupabase();
    void supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);
  const value = useMemo<AuthContextValue>(() => ({
    user: session?.user ?? null,
    loading,
    guest,
    enterGuest,
    exitGuest,
    signIn: async (email, password) => {
      const err = (await getSupabase().auth.signInWithPassword({ email, password })).error?.message ?? null;
      if (!err) exitGuest();
      return err;
    },
    signUp: async (email, password) => {
      const { data, error } = await getSupabase().auth.signUp({ email, password });
      if (error) return error.message;
      if (data.session) exitGuest();
      return data.session ? null : "confirm_email";
    },
    signOut: async () => { exitGuest(); await getSupabase().auth.signOut(); },
  }), [session, loading, guest]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

