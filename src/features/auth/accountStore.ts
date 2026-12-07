import { EXAM_ACCOUNTS } from "./accounts";
import type { ExamAccount } from "./accounts";

export const MANAGED_ACCOUNTS_STORAGE_KEY = "onthi_managed_accounts_v1";

function cloneAccounts(list: ExamAccount[]): ExamAccount[] {
  return list.map((acc) => ({
    username: acc.username.trim(),
    password: acc.password,
    displayName: acc.displayName.trim() || acc.username.trim(),
    role: acc.role === "admin" ? "admin" : "student",
    active: acc.active !== false,
  }));
}

function isValidAccountRecord(item: unknown): item is ExamAccount {
  if (!item || typeof item !== "object") return false;
  const candidate = item as Partial<ExamAccount>;
  return (
    typeof candidate.username === "string" &&
    candidate.username.trim().length > 0 &&
    typeof candidate.password === "string" &&
    candidate.password.length > 0 &&
    typeof candidate.displayName === "string" &&
    (candidate.role === "admin" || candidate.role === "student")
  );
}

export function getDefaultAccounts(): ExamAccount[] {
  return cloneAccounts(EXAM_ACCOUNTS);
}

export function hasManagedAccountsOverride(): boolean {
  try {
    return Boolean(localStorage.getItem(MANAGED_ACCOUNTS_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function getEffectiveAccounts(): ExamAccount[] {
  try {
    const raw = localStorage.getItem(MANAGED_ACCOUNTS_STORAGE_KEY);
    if (!raw) return getDefaultAccounts();

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return getDefaultAccounts();

    const valid = cloneAccounts(parsed.filter(isValidAccountRecord));
    const hasActiveAdmin = valid.some(
      (acc) => acc.role === "admin" && acc.active !== false
    );
    if (!valid.length || !hasActiveAdmin) {
      return getDefaultAccounts();
    }
    return valid;
  } catch {
    return getDefaultAccounts();
  }
}

export function saveManagedAccounts(accounts: ExamAccount[]): void {
  try {
    localStorage.setItem(
      MANAGED_ACCOUNTS_STORAGE_KEY,
      JSON.stringify(cloneAccounts(accounts))
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function resetManagedAccountsStorage(): ExamAccount[] {
  try {
    localStorage.removeItem(MANAGED_ACCOUNTS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return getDefaultAccounts();
}

export function formatAccountsTsCode(accounts: ExamAccount[]): string {
  const serializedItems = cloneAccounts(accounts)
    .map(
      (acc) => `  {
    username: ${JSON.stringify(acc.username)},
    password: ${JSON.stringify(acc.password)},
    displayName: ${JSON.stringify(acc.displayName)},
    role: ${JSON.stringify(acc.role)},
    active: ${acc.active !== false},
  },`
    )
    .join("\n");

  return `export interface ExamAccount {
  /** Tên đăng nhập (không phân biệt hoa/thường) */
  username: string;
  /** Mật khẩu đăng nhập (phân biệt hoa/thường) */
  password: string;
  /** Tên hiển thị trên thanh điều hướng sau khi đăng nhập */
  displayName: string;
  /** Phân quyền tài khoản */
  role: "admin" | "student";
  /** Đặt false nếu muốn tạm khoá tài khoản này */
  active?: boolean;
}

/**
 * DANH SÁCH TÀI KHOẢN ĐƯỢC PHÉP ĐĂNG NHẬP
 * -------------------------------------------------------------------
 * Bạn có thể thêm, đổi mật khẩu hoặc đặt \`active: false\` để khoá tài khoản
 * ngay tại đây, sau đó commit & push lên GitHub để đồng bộ lên web.
 */
export const EXAM_ACCOUNTS: ExamAccount[] = [
${serializedItems}
];
`;
}
