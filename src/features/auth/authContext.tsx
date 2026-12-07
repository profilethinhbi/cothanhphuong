import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

import type { ExamAccount } from "./accounts";
import {
  getEffectiveAccounts,
  hasManagedAccountsOverride,
  resetManagedAccountsStorage,
  saveManagedAccounts,
} from "./accountStore";

export interface AuthUser {
  username: string;
  displayName: string;
  role: "admin" | "student";
}

interface StoredSession {
  username: string;
  password: string;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface CreateAccountInput {
  username: string;
  password: string;
  displayName: string;
  role: "admin" | "student";
  active?: boolean;
}

export interface UpdateAccountInput {
  displayName?: string;
  password?: string;
  role?: "admin" | "student";
  active?: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  accounts: ExamAccount[];
  hasLocalOverrides: boolean;
  login: (username: string, password: string, remember: boolean) => ActionResult;
  logout: () => void;
  createAccount: (input: CreateAccountInput) => ActionResult;
  updateAccount: (username: string, updates: UpdateAccountInput) => ActionResult;
  deleteAccount: (username: string) => ActionResult;
  resetAccounts: () => void;
}

const AUTH_STORAGE_KEY = "onthi_auth_session_v1";
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

function findValidAccount(
  accounts: ExamAccount[],
  username: string,
  password: string
): ExamAccount | undefined {
  const normalized = normalizeUsername(username);
  if (!normalized || !password) return undefined;

  return accounts.find(
    (acc) =>
      acc.active !== false &&
      normalizeUsername(acc.username) === normalized &&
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

function writeStoredSession(payload: StoredSession, remember: boolean): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function clearStoredSession(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function syncActiveSessionAccount(updated: ExamAccount): void {
  try {
    const inLocal = localStorage.getItem(AUTH_STORAGE_KEY);
    const inSession = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!inLocal && !inSession) return;
    writeStoredSession(
      { username: updated.username, password: updated.password },
      Boolean(inLocal)
    );
  } catch {
    // Ignore storage errors
  }
}

function readStoredSession(accounts: ExamAccount[]): AuthUser | null {
  try {
    const raw =
      localStorage.getItem(AUTH_STORAGE_KEY) ||
      sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (!parsed.username || !parsed.password) return null;

    const matched = findValidAccount(accounts, parsed.username, parsed.password);
    if (!matched) {
      clearStoredSession();
      return null;
    }
    return toAuthUser(matched);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<ExamAccount[]>(() => getEffectiveAccounts());
  const [hasLocalOverrides, setHasLocalOverrides] = useState<boolean>(() =>
    hasManagedAccountsOverride()
  );
  const [user, setUser] = useState<AuthUser | null>(() =>
    readStoredSession(getEffectiveAccounts())
  );

  const login = (username: string, password: string, remember: boolean): ActionResult => {
    const currentAccounts = getEffectiveAccounts();
    const trimmed = username.trim();
    if (!trimmed || !password) {
      return {
        ok: false,
        error: "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.",
      };
    }

    const matchedByUsername = currentAccounts.find(
      (acc) => normalizeUsername(acc.username) === normalizeUsername(trimmed)
    );

    if (matchedByUsername && matchedByUsername.active === false) {
      return {
        ok: false,
        error: "Tài khoản này đã bị tạm khoá. Vui lòng liên hệ quản trị viên.",
      };
    }

    const valid = findValidAccount(currentAccounts, trimmed, password);
    if (!valid) {
      return {
        ok: false,
        error: "Tên đăng nhập hoặc mật khẩu chưa chính xác.",
      };
    }

    writeStoredSession(
      {
        username: valid.username,
        password: valid.password,
      },
      remember
    );

    setAccounts(currentAccounts);
    setHasLocalOverrides(hasManagedAccountsOverride());
    setUser(toAuthUser(valid));
    return { ok: true };
  };

  const logout = () => {
    clearStoredSession();
    setUser(null);
  };

  const commitAccounts = (nextAccounts: ExamAccount[]) => {
    saveManagedAccounts(nextAccounts);
    setAccounts(nextAccounts);
    setHasLocalOverrides(true);
  };

  const createAccount = (input: CreateAccountInput): ActionResult => {
    if (user?.role !== "admin") {
      return { ok: false, error: "Chỉ tài khoản quản trị mới có quyền thao tác." };
    }

    const cleanUsername = input.username.trim();
    const cleanDisplayName = input.displayName.trim() || cleanUsername;
    const cleanPassword = input.password;

    if (cleanUsername.length < 3) {
      return { ok: false, error: "Tên đăng nhập phải có ít nhất 3 ký tự." };
    }
    if (!USERNAME_PATTERN.test(cleanUsername)) {
      return {
        ok: false,
        error: "Tên đăng nhập chỉ được gồm chữ cái, số, dấu chấm (.), gạch dưới (_) hoặc gạch ngang (-).",
      };
    }
    if (cleanPassword.length < 4) {
      return { ok: false, error: "Mật khẩu phải có ít nhất 4 ký tự." };
    }

    const exists = accounts.some(
      (acc) => normalizeUsername(acc.username) === normalizeUsername(cleanUsername)
    );
    if (exists) {
      return {
        ok: false,
        error: `Tài khoản "${cleanUsername}" đã tồn tại.`,
      };
    }

    const nextAccount: ExamAccount = {
      username: cleanUsername,
      password: cleanPassword,
      displayName: cleanDisplayName,
      role: input.role === "admin" ? "admin" : "student",
      active: input.active !== false,
    };

    commitAccounts([...accounts, nextAccount]);
    return { ok: true };
  };

  const updateAccount = (username: string, updates: UpdateAccountInput): ActionResult => {
    if (user?.role !== "admin") {
      return { ok: false, error: "Chỉ tài khoản quản trị mới có quyền thao tác." };
    }

    const normalizedTarget = normalizeUsername(username);
    const target = accounts.find(
      (acc) => normalizeUsername(acc.username) === normalizedTarget
    );
    if (!target) {
      return { ok: false, error: "Không tìm thấy tài khoản cần cập nhật." };
    }

    if (updates.password !== undefined && updates.password.length < 4) {
      return { ok: false, error: "Mật khẩu mới phải có ít nhất 4 ký tự." };
    }

    const nextRole = updates.role ?? target.role;
    const nextActive = updates.active ?? target.active !== false;
    const isSelf = normalizeUsername(user.username) === normalizedTarget;

    if (isSelf && (!nextActive || nextRole !== "admin")) {
      return {
        ok: false,
        error: "Không thể tự khoá hoặc hạ quyền tài khoản quản trị đang đăng nhập.",
      };
    }

    const remainingActiveAdmins = accounts.filter(
      (acc) =>
        normalizeUsername(acc.username) !== normalizedTarget &&
        acc.role === "admin" &&
        acc.active !== false
    );
    if (remainingActiveAdmins.length === 0 && (nextRole !== "admin" || !nextActive)) {
      return {
        ok: false,
        error: "Hệ thống phải giữ lại ít nhất 1 tài khoản Admin đang hoạt động.",
      };
    }

    const nextTarget: ExamAccount = {
      ...target,
      displayName:
        updates.displayName !== undefined
          ? updates.displayName.trim() || target.username
          : target.displayName,
      password: updates.password !== undefined ? updates.password : target.password,
      role: nextRole,
      active: nextActive,
    };

    const nextAccounts = accounts.map((acc) =>
      normalizeUsername(acc.username) === normalizedTarget ? nextTarget : acc
    );
    commitAccounts(nextAccounts);

    if (isSelf) {
      syncActiveSessionAccount(nextTarget);
      setUser(toAuthUser(nextTarget));
    }

    return { ok: true };
  };

  const deleteAccount = (username: string): ActionResult => {
    if (user?.role !== "admin") {
      return { ok: false, error: "Chỉ tài khoản quản trị mới có quyền thao tác." };
    }

    const normalizedTarget = normalizeUsername(username);
    const target = accounts.find(
      (acc) => normalizeUsername(acc.username) === normalizedTarget
    );
    if (!target) {
      return { ok: false, error: "Không tìm thấy tài khoản cần xoá." };
    }

    if (normalizeUsername(user.username) === normalizedTarget) {
      return { ok: false, error: "Không thể tự xoá tài khoản đang đăng nhập." };
    }

    const remainingActiveAdmins = accounts.filter(
      (acc) =>
        normalizeUsername(acc.username) !== normalizedTarget &&
        acc.role === "admin" &&
        acc.active !== false
    );
    if (remainingActiveAdmins.length === 0) {
      return {
        ok: false,
        error: "Phải giữ lại ít nhất 1 tài khoản Admin đang hoạt động.",
      };
    }

    const nextAccounts = accounts.filter(
      (acc) => normalizeUsername(acc.username) !== normalizedTarget
    );
    commitAccounts(nextAccounts);
    return { ok: true };
  };

  const resetAccounts = () => {
    if (user?.role !== "admin") return;
    const defaults = resetManagedAccountsStorage();
    setAccounts(defaults);
    setHasLocalOverrides(false);

    const matchedSelf = defaults.find(
      (acc) => normalizeUsername(acc.username) === normalizeUsername(user.username)
    );
    if (matchedSelf && matchedSelf.active !== false) {
      syncActiveSessionAccount(matchedSelf);
      setUser(toAuthUser(matchedSelf));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accounts,
        hasLocalOverrides,
        login,
        logout,
        createAccount,
        updateAccount,
        deleteAccount,
        resetAccounts,
      }}
    >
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
