import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import FullExamResultsTable from "@/pages/publications/components/FullExamResultsTable";
import { DEFAULT_EXAM_SETS } from "@/pages/publications/defaultExamData";
import {
  loadAttempts,
  loadUploadedExams,
} from "@/pages/publications/examAnalytics";
import type { ExamAccount } from "./accounts";
import { formatAccountsTsCode } from "./accountStore";
import { useAuth } from "./authContext";
import "./AdminUsersPage.css";

function generateRandomPassword(length = 8): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export default function AdminUsersPage() {
  const {
    user,
    accounts,
    hasLocalOverrides,
    createAccount,
    updateAccount,
    deleteAccount,
    resetAccounts,
  } = useAuth();
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const isEn = i18n.language === "en";

  const allExams = useMemo(
    () => [...loadUploadedExams(), ...DEFAULT_EXAM_SETS],
    []
  );
  const attempts = useMemo(() => loadAttempts(), []);

  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"student" | "admin">("student");
  const [showNewPassword, setShowNewPassword] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "student" | "admin">("all");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const [editingUsername, setEditingUsername] = useState<string | null>(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editRole, setEditRole] = useState<"student" | "admin">("student");

  const [confirmDeleteUsername, setConfirmDeleteUsername] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const stats = useMemo(() => {
    const total = accounts.length;
    const active = accounts.filter((acc) => acc.active !== false).length;
    const students = accounts.filter((acc) => acc.role === "student").length;
    const admins = accounts.filter((acc) => acc.role === "admin").length;
    return { total, active, students, admins };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (roleFilter !== "all" && acc.role !== roleFilter) return false;
      if (!q) return true;
      return (
        acc.username.toLowerCase().includes(q) ||
        acc.displayName.toLowerCase().includes(q)
      );
    });
  }, [accounts, roleFilter, searchQuery]);

  const showToast = (type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const res = createAccount({
      username,
      displayName,
      password,
      role,
      active: true,
    });
    if (!res.ok) {
      showToast("err", res.error || (isEn ? "Cannot create account." : "Không thể tạo tài khoản."));
      return;
    }

    const createdUser = username.trim();
    setUsername("");
    setDisplayName("");
    setPassword("");
    setRole("student");
    showToast(
      "ok",
      isEn
        ? `Created account "${createdUser}".`
        : `Đã tạo tài khoản "${createdUser}".`
    );
  };

  const startEdit = (acc: ExamAccount) => {
    setConfirmDeleteUsername(null);
    setEditingUsername(acc.username);
    setEditDisplayName(acc.displayName);
    setEditPassword(acc.password);
    setEditRole(acc.role);
  };

  const cancelEdit = () => {
    setEditingUsername(null);
    setEditDisplayName("");
    setEditPassword("");
  };

  const saveEdit = (targetUsername: string) => {
    const res = updateAccount(targetUsername, {
      displayName: editDisplayName,
      password: editPassword,
      role: editRole,
    });
    if (!res.ok) {
      showToast("err", res.error || (isEn ? "Cannot update account." : "Không thể cập nhật tài khoản."));
      return;
    }
    setEditingUsername(null);
    showToast(
      "ok",
      isEn
        ? `Updated account "${targetUsername}".`
        : `Đã cập nhật tài khoản "${targetUsername}".`
    );
  };

  const toggleActive = (acc: ExamAccount) => {
    const nextActive = acc.active === false;
    const res = updateAccount(acc.username, { active: nextActive });
    if (!res.ok) {
      showToast("err", res.error || (isEn ? "Action not allowed." : "Không thể thực hiện."));
      return;
    }
    showToast(
      "ok",
      nextActive
        ? isEn
          ? `Unlocked "${acc.username}".`
          : `Đã mở khoá tài khoản "${acc.username}".`
        : isEn
          ? `Locked "${acc.username}".`
          : `Đã tạm khoá tài khoản "${acc.username}".`
    );
  };

  const handleDelete = (targetUsername: string) => {
    const res = deleteAccount(targetUsername);
    setConfirmDeleteUsername(null);
    if (!res.ok) {
      showToast("err", res.error || (isEn ? "Cannot delete account." : "Không thể xoá tài khoản."));
      return;
    }
    showToast(
      "ok",
      isEn
        ? `Deleted account "${targetUsername}".`
        : `Đã xoá tài khoản "${targetUsername}".`
    );
  };

  const handleCopyCredentials = async (acc: ExamAccount) => {
    const text = isEn
      ? `Exam Prep Login\nURL: ${window.location.origin}\nUsername: ${acc.username}\nPassword: ${acc.password}`
      : `Thông tin đăng nhập Ôn thi B2\nLink: ${window.location.origin}\nTài khoản: ${acc.username}\nMật khẩu: ${acc.password}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast(
        "ok",
        isEn
          ? `Copied login details for "${acc.username}".`
          : `Đã copy tài khoản & mật khẩu của "${acc.username}" để gửi cho học viên.`
      );
    } catch {
      showToast(
        "err",
        isEn
          ? "Browser blocked clipboard access."
          : "Trình duyệt không cho phép copy tự động."
      );
    }
  };

  const handleCopyAccountsTs = async () => {
    const code = formatAccountsTsCode(accounts);
    try {
      await navigator.clipboard.writeText(code);
      showToast(
        "ok",
        isEn
          ? "Copied accounts.ts code. Replace src/features/auth/accounts.ts & push to sync across all devices."
          : "Đã copy mã accounts.ts. Dán vào src/features/auth/accounts.ts và push lên GitHub để áp dụng cho mọi thiết bị."
      );
    } catch {
      showToast(
        "err",
        isEn
          ? "Could not copy to clipboard — use Download accounts.ts instead."
          : "Không copy được tự động, hãy dùng nút Tải accounts.ts."
      );
    }
  };

  const handleDownloadAccountsTs = () => {
    const code = formatAccountsTsCode(accounts);
    const blob = new Blob([code], { type: "text/typescript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "accounts.ts";
    link.click();
    URL.revokeObjectURL(url);
    showToast(
      "ok",
      isEn
        ? "Downloaded accounts.ts."
        : "Đã tải file accounts.ts."
    );
  };

  const handleResetDefaults = () => {
    resetAccounts();
    setConfirmReset(false);
    setEditingUsername(null);
    setConfirmDeleteUsername(null);
    showToast(
      "ok",
      isEn
        ? "Restored account list from built-in defaults."
        : "Đã khôi phục danh sách tài khoản về mặc định trong mã nguồn."
    );
  };

  return (
    <div className="admin-page">
      <div className="admin-container">
        <header className="admin-header">
          <div>
            <span className="admin-kicker">
              {isEn ? "ADMINISTRATION • ACCESS CONTROL" : "QUẢN TRỊ HỆ THỐNG • PHÂN QUYỀN"}
            </span>
            <h1 className="admin-title">
              {isEn ? "Account Management" : "Quản lý tài khoản học viên"}
            </h1>
            <p className="admin-subtitle">
              {isEn
                ? "Create, lock, update passwords, or remove sub-accounts. Only visible to administrator accounts."
                : "Tạo tài khoản con cho học viên, cấp/đổi mật khẩu, tạm khoá hoặc xoá tài khoản. Tab này chỉ hiển thị với tài khoản Admin."}
            </p>
          </div>

          <div className="admin-sync-actions">
            <button
              type="button"
              className="admin-btn admin-btn--outline"
              onClick={handleCopyAccountsTs}
            >
              {isEn ? "Copy accounts.ts" : "Copy mã accounts.ts"}
            </button>
            <button
              type="button"
              className="admin-btn admin-btn--outline"
              onClick={handleDownloadAccountsTs}
            >
              {isEn ? "Download accounts.ts" : "Tải accounts.ts"}
            </button>
            {hasLocalOverrides && (
              confirmReset ? (
                <div className="admin-confirm-inline">
                  <button
                    type="button"
                    className="admin-btn admin-btn--danger"
                    onClick={handleResetDefaults}
                  >
                    {isEn ? "Confirm reset" : "Xác nhận khôi phục"}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--ghost"
                    onClick={() => setConfirmReset(false)}
                  >
                    {isEn ? "Cancel" : "Huỷ"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="admin-btn admin-btn--ghost"
                  onClick={() => setConfirmReset(true)}
                >
                  {isEn ? "Reset to defaults" : "Khôi phục mặc định"}
                </button>
              )
            )}
          </div>
        </header>

        <div className="admin-notice" role="note">
          <span className="admin-notice-badge">
            {hasLocalOverrides
              ? isEn
                ? "Saved in this browser"
                : "Đã lưu trên trình duyệt này"
              : isEn
                ? "Synced with source code"
                : "Đang khớp mã nguồn mặc định"}
          </span>
          <p>
            {isEn ? (
              <>
                Because this site uses frontend-only authentication (no database server),
                accounts created or deleted here take effect immediately on{" "}
                <strong>this browser/device</strong>. To publish changes to{" "}
                <strong>all students&apos; phones/computers</strong>, click{" "}
                <strong>Copy accounts.ts</strong> and update{" "}
                <code>src/features/auth/accounts.ts</code> before pushing to GitHub/Vercel.
              </>
            ) : (
              <>
                Vì hệ thống đang chạy chế độ Frontend (không dùng máy chủ/CSDL), tài khoản bạn
                thêm hoặc xoá ở đây có hiệu lực ngay trên <strong>trình duyệt / máy này</strong>.
                Để đồng bộ cho học viên đăng nhập từ <strong>điện thoại hoặc máy khác</strong>, bấm{" "}
                <strong>Copy mã accounts.ts</strong> (hoặc tải file) để cập nhật vào mã nguồn và
                đẩy lên Vercel — hoặc gửi file cho mình đồng bộ giúp bạn.
              </>
            )}
          </p>
        </div>

        <section className="admin-stats" aria-label={isEn ? "Account summary" : "Thống kê tài khoản"}>
          <div className="admin-stat-card">
            <span className="admin-stat-label">{isEn ? "Total accounts" : "Tổng tài khoản"}</span>
            <strong className="admin-stat-value">{stats.total}</strong>
          </div>
          <div className="admin-stat-card">
            <span className="admin-stat-label">{isEn ? "Active" : "Đang hoạt động"}</span>
            <strong className="admin-stat-value admin-stat-value--ok">{stats.active}</strong>
          </div>
          <div className="admin-stat-card">
            <span className="admin-stat-label">{isEn ? "Student accounts" : "Tài khoản con (Học viên)"}</span>
            <strong className="admin-stat-value">{stats.students}</strong>
          </div>
          <div className="admin-stat-card">
            <span className="admin-stat-label">{isEn ? "Administrators" : "Quản trị viên"}</span>
            <strong className="admin-stat-value admin-stat-value--gold">{stats.admins}</strong>
          </div>
        </section>

        {feedback && (
          <div
            className={`admin-toast ${
              feedback.type === "ok" ? "admin-toast--ok" : "admin-toast--err"
            }`}
            role="status"
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              className="admin-toast-close"
              onClick={() => setFeedback(null)}
              aria-label={isEn ? "Dismiss" : "Đóng"}
            >
              ×
            </button>
          </div>
        )}

        <div className="admin-grid">
          <section className="admin-card admin-create-card" aria-labelledby="create-account-heading">
            <h2 id="create-account-heading" className="admin-card-title">
              {isEn ? "Create new sub-account" : "Tạo tài khoản con mới"}
            </h2>
            <p className="admin-card-desc">
              {isEn
                ? "Add a student or co-admin account with a custom password."
                : "Cấp tên đăng nhập và mật khẩu riêng cho từng học viên."}
            </p>

            <form className="admin-form" onSubmit={handleCreate} noValidate>
              <div className="admin-field">
                <label htmlFor="new-username">
                  {isEn ? "Username *" : "Tên đăng nhập *"}
                </label>
                <input
                  id="new-username"
                  type="text"
                  placeholder={isEn ? "e.g. hocvien02" : "VD: hocvien02"}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="off"
                />
                <span className="admin-hint">
                  {isEn
                    ? "Letters, numbers, ., _, - (min 3 characters, no spaces)."
                    : "Chữ cái, số, ., _, - (tối thiểu 3 ký tự, viết liền không dấu)."}
                </span>
              </div>

              <div className="admin-field">
                <label htmlFor="new-display-name">
                  {isEn ? "Display name" : "Tên hiển thị"}
                </label>
                <input
                  id="new-display-name"
                  type="text"
                  placeholder={isEn ? "e.g. Nguyen Van A" : "VD: Nguyễn Văn A"}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>

              <div className="admin-field">
                <div className="admin-label-row">
                  <label htmlFor="new-password">
                    {isEn ? "Password *" : "Mật khẩu *"}
                  </label>
                  <button
                    type="button"
                    className="admin-link-btn"
                    onClick={() => {
                      setPassword(generateRandomPassword(8));
                      setShowNewPassword(true);
                    }}
                  >
                    {isEn ? "Generate random" : "Tạo ngẫu nhiên"}
                  </button>
                </div>
                <div className="admin-pw-input-wrap">
                  <input
                    id="new-password"
                    type={showNewPassword ? "text" : "password"}
                    placeholder={isEn ? "At least 4 characters..." : "Tối thiểu 4 ký tự..."}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="admin-pw-toggle"
                    onClick={() => setShowNewPassword((v) => !v)}
                  >
                    {showNewPassword ? (isEn ? "Hide" : "Ẩn") : isEn ? "Show" : "Hiện"}
                  </button>
                </div>
              </div>

              <div className="admin-field">
                <label htmlFor="new-role">{isEn ? "Role" : "Phân quyền"}</label>
                <select
                  id="new-role"
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value === "admin" ? "admin" : "student")
                  }
                >
                  <option value="student">
                    {isEn ? "Student (Exam Prep only)" : "Học viên (Chỉ làm bài ôn thi)"}
                  </option>
                  <option value="admin">
                    {isEn ? "Admin (Full management)" : "Quản trị viên (Có tab Quản trị)"}
                  </option>
                </select>
              </div>

              <button type="submit" className="admin-btn admin-btn--primary admin-submit-btn">
                {isEn ? "+ Create account" : "+ Tạo tài khoản"}
              </button>
            </form>
          </section>

          <section className="admin-card admin-list-card" aria-labelledby="account-list-heading">
            <div className="admin-list-header">
              <div>
                <h2 id="account-list-heading" className="admin-card-title">
                  {isEn ? "Account directory" : "Danh sách tài khoản"} ({filteredAccounts.length})
                </h2>
              </div>

              <div className="admin-list-filters">
                <input
                  type="search"
                  className="admin-search-input"
                  placeholder={isEn ? "Search username or name..." : "Tìm tên đăng nhập hoặc họ tên..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <select
                  className="admin-role-select"
                  value={roleFilter}
                  onChange={(e) =>
                    setRoleFilter(e.target.value as "all" | "student" | "admin")
                  }
                  aria-label={isEn ? "Filter by role" : "Lọc theo quyền"}
                >
                  <option value="all">{isEn ? "All roles" : "Tất cả quyền"}</option>
                  <option value="student">{isEn ? "Students" : "Học viên"}</option>
                  <option value="admin">{isEn ? "Admins" : "Quản trị"}</option>
                </select>
              </div>
            </div>

            {filteredAccounts.length === 0 ? (
              <div className="admin-empty">
                {isEn
                  ? "No accounts match your filter."
                  : "Không tìm thấy tài khoản nào phù hợp."}
              </div>
            ) : (
              <div className="admin-account-list">
                {filteredAccounts.map((acc) => {
                  const isSelf =
                    user?.username.trim().toLowerCase() ===
                    acc.username.trim().toLowerCase();
                  const isActive = acc.active !== false;
                  const isEditing = editingUsername === acc.username;
                  const isConfirmDelete = confirmDeleteUsername === acc.username;
                  const isPwShown = Boolean(revealedPasswords[acc.username]);

                  return (
                    <article
                      key={acc.username}
                      className={`admin-account-item ${!isActive ? "is-locked" : ""}`}
                    >
                      <div className="admin-account-main">
                        <div className="admin-account-identity">
                          <div className="admin-account-top-row">
                            <strong className="admin-account-display">{acc.displayName}</strong>
                            <span
                              className={`admin-badge ${
                                acc.role === "admin"
                                  ? "admin-badge--admin"
                                  : "admin-badge--student"
                              }`}
                            >
                              {acc.role === "admin"
                                ? isEn
                                  ? "Admin"
                                  : "Quản trị"
                                : isEn
                                  ? "Student"
                                  : "Học viên"}
                            </span>
                            <span
                              className={`admin-badge ${
                                isActive ? "admin-badge--active" : "admin-badge--locked"
                              }`}
                            >
                              {isActive
                                ? isEn
                                  ? "Active"
                                  : "Hoạt động"
                                : isEn
                                  ? "Locked"
                                  : "Đã khoá"}
                            </span>
                            {isSelf && (
                              <span className="admin-badge admin-badge--self">
                                {isEn ? "You" : "Đang đăng nhập"}
                              </span>
                            )}
                          </div>

                          <div className="admin-account-meta">
                            <span>
                              {isEn ? "Username:" : "Tài khoản:"}{" "}
                              <code>{acc.username}</code>
                            </span>
                            <span className="admin-meta-sep">•</span>
                            <span className="admin-pw-inline">
                              {isEn ? "Password:" : "Mật khẩu:"}{" "}
                              <code>
                                {isPwShown ? acc.password : "•".repeat(Math.min(10, Math.max(6, acc.password.length)))}
                              </code>
                              <button
                                type="button"
                                className="admin-inline-toggle"
                                onClick={() =>
                                  setRevealedPasswords((prev) => ({
                                    ...prev,
                                    [acc.username]: !prev[acc.username],
                                  }))
                                }
                              >
                                {isPwShown ? (isEn ? "Hide" : "Ẩn") : isEn ? "Show" : "Xem"}
                              </button>
                            </span>
                          </div>
                        </div>

                        <div className="admin-account-actions">
                          <button
                            type="button"
                            className="admin-btn admin-btn--sm admin-btn--ghost"
                            onClick={() => handleCopyCredentials(acc)}
                          >
                            {isEn ? "Copy login" : "Copy TK/MK"}
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn--sm admin-btn--outline"
                            onClick={() => (isEditing ? cancelEdit() : startEdit(acc))}
                          >
                            {isEditing ? (isEn ? "Close" : "Đóng") : isEn ? "Edit" : "Sửa"}
                          </button>
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm admin-btn--outline"
                                onClick={() => toggleActive(acc)}
                              >
                                {isActive
                                  ? isEn
                                    ? "Lock"
                                    : "Khoá"
                                  : isEn
                                    ? "Unlock"
                                    : "Mở khoá"}
                              </button>
                              {isConfirmDelete ? (
                                <div className="admin-confirm-inline">
                                  <button
                                    type="button"
                                    className="admin-btn admin-btn--sm admin-btn--danger"
                                    onClick={() => handleDelete(acc.username)}
                                  >
                                    {isEn ? "Confirm" : "Xoá luôn"}
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-btn admin-btn--sm admin-btn--ghost"
                                    onClick={() => setConfirmDeleteUsername(null)}
                                  >
                                    {isEn ? "Cancel" : "Huỷ"}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--sm admin-btn--danger-outline"
                                  onClick={() => {
                                    setEditingUsername(null);
                                    setConfirmDeleteUsername(acc.username);
                                  }}
                                >
                                  {isEn ? "Delete" : "Xoá"}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <div className="admin-edit-drawer">
                          <div className="admin-edit-grid">
                            <div className="admin-field">
                              <label>{isEn ? "Display name" : "Tên hiển thị"}</label>
                              <input
                                type="text"
                                value={editDisplayName}
                                onChange={(e) => setEditDisplayName(e.target.value)}
                              />
                            </div>
                            <div className="admin-field">
                              <label>{isEn ? "Password" : "Mật khẩu mới"}</label>
                              <input
                                type="text"
                                value={editPassword}
                                onChange={(e) => setEditPassword(e.target.value)}
                              />
                            </div>
                            <div className="admin-field">
                              <label>{isEn ? "Role" : "Phân quyền"}</label>
                              <select
                                value={editRole}
                                disabled={isSelf}
                                onChange={(e) =>
                                  setEditRole(
                                    e.target.value === "admin" ? "admin" : "student"
                                  )
                                }
                              >
                                <option value="student">
                                  {isEn ? "Student" : "Học viên"}
                                </option>
                                <option value="admin">
                                  {isEn ? "Admin" : "Quản trị viên"}
                                </option>
                              </select>
                            </div>
                          </div>
                          <div className="admin-edit-footer">
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--primary"
                              onClick={() => saveEdit(acc.username)}
                            >
                              {isEn ? "Save changes" : "Lưu thay đổi"}
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--ghost"
                              onClick={cancelEdit}
                            >
                              {isEn ? "Cancel" : "Huỷ"}
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="admin-results-section">
          <FullExamResultsTable
            exams={allExams}
            attempts={attempts}
            accounts={accounts}
            isAdmin={true}
            currentUsername={user?.username}
            onJumpToExam={() => navigate("/on-thi")}
            title={
              isEn
                ? "Student Full-Exam Results (4/4 Parts Completed)"
                : "Bảng kết quả tổng làm bài của học viên theo thời gian (Đủ 4 Part)"
            }
            subtitle={
              isEn
                ? "Chronological record of each student's total score after completing Parts 1–4 of a test."
                : "Theo dõi toàn bộ học viên đã hoàn thành đủ 4/4 Part của từng đề theo mốc thời gian."
            }
          />
        </div>
      </div>
    </div>
  );
}
