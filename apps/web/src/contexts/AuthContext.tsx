"use client";

import type { Session } from "@supabase/supabase-js";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { supabaseClient } from "@/lib/supabase-client";
import type { Badge, PortfolioItem, PredictionRecord, User } from "@/types";

interface AuthState {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
}

interface AuthContextType extends AuthState {
  isLoggedIn: boolean;
  getToken: () => string | null;
  sendOtp: (
    phone: string
  ) => Promise<{ success: boolean; error?: string; phone?: string }>;
  verifyOtp: (
    phone: string,
    otp: string,
    nickname?: string
  ) => Promise<{
    success: boolean;
    error?: string;
    data?: { isNewUser: boolean };
  }>;
  logout: () => Promise<void>;
  updateNickname: (nickname: string) => Promise<User | null>;
  updateCoins: (amount: number) => Promise<User | null>;
  setCoinsLocal: (coins: number) => void;
  addBadge: (badge: Badge) => Promise<User | null>;
  addPrediction: (record: PredictionRecord) => Promise<User | null>;
  addToPortfolio: (item: PortfolioItem) => Promise<User | null>;
  removeFromPortfolio: (stockId: string) => Promise<User | null>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    session: null,
    isLoading: true,
  });

  useEffect(() => {
    const initAuth = async () => {
      try {
        const {
          data: { session },
        } = await supabaseClient.auth.getSession();

        if (session) {
          const userData = await fetchUserData(session.access_token);
          setState({ user: userData, session, isLoading: false });
        } else {
          setState({ user: null, session: null, isLoading: false });
        }
      } catch (error) {
        console.error("Auth init error:", error);
        setState({ user: null, session: null, isLoading: false });
      }
    };

    initAuth();

    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange(async (event, session) => {
      console.log("Auth state changed:", event);
      if (event === "SIGNED_IN" && session) {
        const userData = await fetchUserData(session.access_token);
        setState({ user: userData, session, isLoading: false });
      } else if (event === "SIGNED_OUT") {
        setState({ user: null, session: null, isLoading: false });
      } else if (event === "TOKEN_REFRESHED" && session) {
        setState((prev) => ({ ...prev, session }));
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const sendOtp = useCallback(async (phone: string) => {
    try {
      const response = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      return response.json();
    } catch (error) {
      console.error("sendOtp error:", error);
      return { success: false, error: "네트워크 오류가 발생했습니다" };
    }
  }, []);

  const verifyOtp = useCallback(
    async (phone: string, otp: string, nickname?: string) => {
      try {
        const response = await fetch("/api/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, otp, nickname }),
        });

        const result = await response.json();

        if (result.success && result.data?.session) {
          await supabaseClient.auth.setSession({
            access_token: result.data.session.access_token,
            refresh_token: result.data.session.refresh_token,
          });

          setState({
            user: result.data.user,
            session: result.data.session,
            isLoading: false,
          });
        }

        return result;
      } catch (error) {
        console.error("verifyOtp error:", error);
        return { success: false, error: "네트워크 오류가 발생했습니다" };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    await supabaseClient.auth.signOut();
    setState({ user: null, session: null, isLoading: false });
  }, []);

  const getToken = useCallback(() => {
    return state.session?.access_token || null;
  }, [state.session]);

  const updateNickname = useCallback(
    async (nickname: string) => {
      if (!state.session) {
        return null;
      }

      const response = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${state.session.access_token}`,
        },
        body: JSON.stringify({ nickname }),
      });

      const result = await response.json();
      if (result.success && state.user) {
        const updatedUser = { ...state.user, nickname };
        setState((prev) => ({ ...prev, user: updatedUser }));
        return updatedUser;
      }
      return null;
    },
    [state.session, state.user]
  );

  const updateCoins = useCallback(
    async (amount: number) => {
      if (!(state.session && state.user)) {
        return null;
      }

      const response = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${state.session.access_token}`,
        },
        body: JSON.stringify({ coinsAdd: amount }),
      });

      const result = await response.json();
      if (result.success) {
        const updatedUser = { ...state.user, coins: result.data.coins };
        setState((prev) => ({ ...prev, user: updatedUser }));
        return updatedUser;
      }
      return null;
    },
    [state.session, state.user]
  );

  const setCoinsLocal = useCallback(
    (coins: number) => {
      if (!state.user) {
        return;
      }
      setState((prev) => ({
        ...prev,
        user: prev.user ? { ...prev.user, coins } : null,
      }));
    },
    [state.user]
  );

  const addBadge = useCallback(
    async (badge: Badge) => {
      if (!(state.session && state.user)) {
        return null;
      }

      const { error } = await supabaseClient.from("user_badges").insert({
        user_id: state.user.id,
        badge_id: badge.id,
        badge_name: badge.name,
        badge_icon: badge.icon,
      });

      if (!error) {
        const updatedUser = {
          ...state.user,
          badges: [...state.user.badges, badge],
        };
        setState((prev) => ({ ...prev, user: updatedUser }));
        return updatedUser;
      }
      return null;
    },
    [state.session, state.user]
  );

  const addPrediction = useCallback(
    async (record: PredictionRecord) => {
      if (!(state.session && state.user)) {
        return null;
      }

      const { error } = await supabaseClient.from("user_predictions").insert({
        user_id: state.user.id,
        prediction_id: record.predictionId,
        option_id: record.optionId,
        bet_amount: record.betAmount,
        result: "pending",
      });

      if (!error) {
        const updatedUser = {
          ...state.user,
          predictions: [...state.user.predictions, record],
        };
        setState((prev) => ({ ...prev, user: updatedUser }));
        return updatedUser;
      }
      return null;
    },
    [state.session, state.user]
  );

  const addToPortfolio = useCallback(
    async (item: PortfolioItem) => {
      if (!(state.session && state.user)) {
        return null;
      }

      const existingIndex = state.user.portfolio.findIndex(
        (p) => p.stockId === item.stockId
      );
      let newPortfolio;
      if (existingIndex >= 0) {
        newPortfolio = [...state.user.portfolio];
        newPortfolio[existingIndex] = item;
      } else {
        newPortfolio = [...state.user.portfolio, item];
      }
      const updatedUser = { ...state.user, portfolio: newPortfolio };
      setState((prev) => ({ ...prev, user: updatedUser }));
      return updatedUser;
    },
    [state.session, state.user]
  );

  const removeFromPortfolio = useCallback(
    async (stockId: string) => {
      if (!(state.session && state.user)) {
        return null;
      }

      const { error } = await supabaseClient
        .from("user_portfolio")
        .delete()
        .eq("user_id", state.user.id)
        .eq("stock_id", stockId);

      if (!error) {
        const updatedUser = {
          ...state.user,
          portfolio: state.user.portfolio.filter((p) => p.stockId !== stockId),
        };
        setState((prev) => ({ ...prev, user: updatedUser }));
        return updatedUser;
      }
      return null;
    },
    [state.session, state.user]
  );

  return (
    <AuthContext.Provider
      value={{
        ...state,
        isLoggedIn: !!state.user,
        getToken,
        sendOtp,
        verifyOtp,
        logout,
        updateNickname,
        updateCoins,
        setCoinsLocal,
        addBadge,
        addPrediction,
        addToPortfolio,
        removeFromPortfolio,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

async function fetchUserData(accessToken: string): Promise<User | null> {
  try {
    const response = await fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const result = await response.json();
    if (result.success) {
      return result.data;
    }
    return null;
  } catch {
    return null;
  }
}
