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

const DEMO_USERS: User[] = [
  { id: "1", name: "Abebe Girma", email: "superadmin@pluszone.com", password: "admin123", role: "super_admin", branch: "Main Branch" },
  { id: "2", name: "Tigist Haile", email: "admin@pluszone.com", password: "admin123", role: "admin", branch: "Main Branch" },
  { id: "3", name: "Dawit Tesfaye", email: "user@pluszone.com", password: "user123", role: "employee", branch: "Main Branch" },
];

interface AuthContextType {
  user: User | null;
  loading: boolean;
  users: User[];
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  addUser: (data: Omit<User, "id">) => boolean;
  updateUser: (id: string, updates: Partial<User>) => void;
  deleteUser: (id: string) => void;
  resetPassword: (id: string, newPassword: string) => void;
  canManageUsers: () => boolean;
  canAddUsers: () => boolean;
  canDeleteUsers: () => boolean;
  canEditUsers: () => boolean;
  canEditUserEmail: () => boolean;
  canChangeUserRole: () => boolean;
  canResetUserPassword: () => boolean;
  canDelete: () => boolean;
  canEdit: () => boolean;
  canManageFinancials: () => boolean;
  canManageCategories: () => boolean;
  canAddBranches: () => boolean;
  canSendReports: () => boolean;
  canOverrideCorrections: () => boolean;
  isSuperAdmin: () => boolean;
  isAdmin: () => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const AUTH_KEY = "@pluszone/auth";
const USERS_KEY = "@pluszone/users_list";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<User[]>(DEMO_USERS);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(AUTH_KEY),
      AsyncStorage.getItem(USERS_KEY),
    ]).then(([authData, usersData]) => {
      if (authData) {
        try { setUser(JSON.parse(authData)); } catch {}
      }
      if (usersData) {
        try { setUsers(JSON.parse(usersData)); } catch {}
      } else {
        AsyncStorage.setItem(USERS_KEY, JSON.stringify(DEMO_USERS));
      }
      setLoading(false);
    });
  }, []);

  const persistUsers = useCallback((list: User[]) => {
    setUsers(list);
    AsyncStorage.setItem(USERS_KEY, JSON.stringify(list));
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    const stored = await AsyncStorage.getItem(USERS_KEY);
    const list: User[] = stored ? JSON.parse(stored) : DEMO_USERS;
    const found = list.find(
      (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password
    );
    if (found) {
      await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(found));
      setUser(found);
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(AUTH_KEY);
    setUser(null);
  }, []);

  const addUser = useCallback((data: Omit<User, "id">): boolean => {
    if (users.some((u) => u.email.toLowerCase() === data.email.toLowerCase())) return false;
    const newUser: User = { ...data, id: Date.now().toString() };
    persistUsers([...users, newUser]);
    return true;
  }, [users, persistUsers]);

  const updateUser = useCallback((id: string, updates: Partial<User>) => {
    const updated = users.map((u) => u.id === id ? { ...u, ...updates } : u);
    persistUsers(updated);
    if (user?.id === id) {
      const updatedUser = { ...user, ...updates };
      setUser(updatedUser);
      AsyncStorage.setItem(AUTH_KEY, JSON.stringify(updatedUser));
    }
  }, [users, user, persistUsers]);

  const deleteUser = useCallback((id: string) => {
    persistUsers(users.filter((u) => u.id !== id));
  }, [users, persistUsers]);

  const resetPassword = useCallback((id: string, newPassword: string) => {
    updateUser(id, { password: newPassword });
  }, [updateUser]);

  const isSuperAdmin = useCallback(() => user?.role === "super_admin", [user]);
  const isAdmin = useCallback(() => user?.role === "admin", [user]);

  const canManageUsers = useCallback(() => user?.role === "super_admin", [user]);
  const canAddUsers = useCallback(() => user?.role === "super_admin", [user]);
  const canDeleteUsers = useCallback(() => user?.role === "super_admin", [user]);
  const canEditUsers = useCallback(() => user?.role === "super_admin" || user?.role === "admin", [user]);
  const canEditUserEmail = useCallback(() => user?.role === "super_admin", [user]);
  const canChangeUserRole = useCallback(() => user?.role === "super_admin", [user]);
  const canResetUserPassword = useCallback(() => user?.role === "super_admin", [user]);

  const canDelete = useCallback(() => user?.role === "super_admin" || user?.role === "admin", [user]);
  const canEdit = useCallback(() => user?.role === "super_admin" || user?.role === "admin", [user]);
  const canManageFinancials = useCallback(() => user?.role === "super_admin" || user?.role === "admin", [user]);
  const canManageCategories = useCallback(() => user?.role !== "employee", [user]);
  const canAddBranches = useCallback(() => user?.role === "super_admin", [user]);
  const canSendReports = useCallback(() => user?.role === "super_admin", [user]);
  const canOverrideCorrections = useCallback(() => user?.role === "super_admin", [user]);

  return (
    <AuthContext.Provider value={{
      user, loading, users,
      login, logout,
      addUser, updateUser, deleteUser, resetPassword,
      canManageUsers, canAddUsers, canDeleteUsers, canEditUsers,
      canEditUserEmail, canChangeUserRole, canResetUserPassword,
      canDelete, canEdit, canManageFinancials,
      canManageCategories, canAddBranches, canSendReports, canOverrideCorrections,
      isSuperAdmin, isAdmin,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
