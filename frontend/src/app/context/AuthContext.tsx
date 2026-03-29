import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  type User,
  type Company,
  getUserByEmail,
  getUserById,
  createUser,
  createCompany,
  updateUser,
  setCurrentUserId,
  clearCurrentUserId,
  getCurrentUserId,
  getCompany,
} from "../store/data";

interface SignupData {
  name: string;
  email: string;
  password: string;
  companyName: string;
  country: string;
  countryCode: string;
  currency: string;
  currencySymbol: string;
  currencyName: string;
}

interface AuthContextType {
  currentUser: User | null;
  company: Company | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  signup: (data: SignupData) => Promise<{ success: boolean; error?: string }>;
  refreshUser: () => void;
  refreshCompany: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadSession = useCallback(() => {
    const userId = getCurrentUserId();
    if (userId) {
      const user = getUserById(userId);
      if (user && user.isActive) {
        setCurrentUser(user);
        setCompany(getCompany());
      } else {
        clearCurrentUserId();
      }
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = useCallback(
    async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
      const user = getUserByEmail(email);
      if (!user) return { success: false, error: "No account found with this email." };
      if (!user.isActive) return { success: false, error: "Account is inactive. Contact admin." };
      if (user.password !== password) return { success: false, error: "Incorrect password." };
      setCurrentUserId(user.id);
      setCurrentUser(user);
      setCompany(getCompany());
      return { success: true };
    },
    []
  );

  const logout = useCallback(() => {
    clearCurrentUserId();
    setCurrentUser(null);
    setCompany(null);
  }, []);

  const signup = useCallback(
    async (data: SignupData): Promise<{ success: boolean; error?: string }> => {
      const existing = getUserByEmail(data.email);
      if (existing) return { success: false, error: "An account with this email already exists." };

      // Create user first to get real id
      const tempUser = createUser({
        email: data.email,
        password: data.password,
        name: data.name,
        role: "admin",
        companyId: "pending",
      });

      // Create company with real adminId
      const comp = createCompany({
        name: data.companyName,
        country: data.country,
        countryCode: data.countryCode,
        currency: data.currency,
        currencySymbol: data.currencySymbol,
        currencyName: data.currencyName,
        adminId: tempUser.id,
      });

      // Update user with real companyId
      updateUser(tempUser.id, { companyId: comp.id });
      const finalUser = getUserById(tempUser.id)!;

      setCurrentUserId(finalUser.id);
      setCurrentUser(finalUser);
      setCompany(comp);
      return { success: true };
    },
    []
  );

  const refreshUser = useCallback(() => {
    const userId = getCurrentUserId();
    if (userId) setCurrentUser(getUserById(userId) ?? null);
  }, []);

  const refreshCompany = useCallback(() => {
    setCompany(getCompany());
  }, []);

  return (
    <AuthContext.Provider value={{ currentUser, company, isLoading, login, logout, signup, refreshUser, refreshCompany }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}