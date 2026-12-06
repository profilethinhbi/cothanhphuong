import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

import { EXAM_ACCOUNTS } from "./accounts";
import type { ExamAccount } from "./accounts";

export interface AuthUser {
  username: string;
  displayName: string;
  role: "admin" | "student";
}

interface StoredSession {
  username: string;
  password: string;
}

interface LoginResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  login: (username: string, password: string, remember: boolean) => LoginResult;
  logout: () => void;
}

const AUTH_STORAGE_KEY = "onthi_auth_session_v1";

const AuthContext = createContext<AuthContextValue | null>(null);

function findValidAccount(username: string, password: string): ExamAccount | undefined {
  const normalized = username.trim().toLowerCase();
  if (!normalized || !password) return undefined;

  return EXAM_ACCOUNTS.find(
    (acc) =>
      acc.active !== false &&
      acc.username.trim().toLowerCase() === normalized &&
      acc.password === password
  );
}

function toAuthUser(acc: ExamAccount): AuthUser {
  return {
    username: acc.username,
    displayName: acc.displayName,
    role: acc.role,
  };
}

function readStoredSession(): AuthUser | null {
  try {
    const raw =
      localStorage.getItem(AUTH_STORAGE_KEY) ||
      sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (!parsed.username || !parsed.password) return null;

    const matched = findValidAccount(parsed.username, parsed.password);
    if (!matched) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return toAuthUser(matched);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readStoredSession());

  const login = (username: string, password: string, remember: boolean): LoginResult => {
    const trimmed = username.trim();
    if (!trimmed || !password) {
      return {
        ok: false,
        error: "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.",
      };
    }

    const matchedByUsername = EXAM_ACCOUNTS.find(
      (acc) => acc.username.trim().toLowerCase() === trimmed.toLowerCase()
    );

    if (matchedByUsername && matchedByUsername.active === false) {
      return {
        ok: false,
        error: "Tài khoản này đã bị tạm khoá. Vui lòng liên hệ quản trị viên.",
      };
    }

    const valid = findValidAccount(trimmed, password);
    if (!valid) {
      return {
        ok: false,
        error: "Tên đăng nhập hoặc mật khẩu chưa chính xác.",
      };
    }

    const payload: StoredSession = {
      username: valid.username,
      password: valid.password,
    };

    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      const storage = remember ? localStorage : sessionStorage;
      storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors in restricted browsing modes
    }

    setUser(toAuthUser(valid));
    return { ok: true };
  };

  const logout = () => {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
