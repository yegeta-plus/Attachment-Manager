import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type UserRole = "super_admin" | "admin" | "employee";

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  branch: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  canManageUsers: () => boolean;
  canDelete: () => boolean;
  canEdit: () => boolean;
  canManageFinancials: () => boolean;
}

const DEMO_USERS: User[] = [
  { id: "1", name: "Abebe Girma", email: "superadmin@pluszone.com", password: "admin123", role: "super_admin", branch: "Main Branch" },
  { id: "2", name: "Tigist Haile", email: "admin@pluszone.com", password: "admin123", role: "admin", branch: "Main Branch" },
  { id: "3", name: "Dawit Tesfaye", email: "user@pluszone.com", password: "user123", role: "employee", branch: "Main Branch" },
];

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const AUTH_STORAGE_KEY = "@pluszone/auth";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(AUTH_STORAGE_KEY).then((data) => {
      if (data) {
        try { setUser(JSON.parse(data)); } catch {}
      }
      setLoading(false);
    });
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    const found = DEMO_USERS.find(
      (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password
    );
    if (found) {
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(found));
      setUser(found);
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    setUser(null);
  }, []);

  const canManageUsers = useCallback(() => user?.role === "super_admin", [user]);
  const canDelete = useCallback(() => user?.role === "super_admin" || user?.role === "admin", [user]);
  const canEdit = useCallback(() => user?.role === "super_admin" || user?.role === "admin", [user]);
  const canManageFinancials = useCallback(() => user?.role === "super_admin" || user?.role === "admin", [user]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, canManageUsers, canDelete, canEdit, canManageFinancials }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
