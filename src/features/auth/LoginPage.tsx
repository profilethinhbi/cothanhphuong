import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useAuth } from "./authContext";
import "./LoginPage.css";

interface LoginPageProps {
  onOpenTeacherAbout?: () => void;
  onLoginSuccess?: () => void;
}

export default function LoginPage({
  onOpenTeacherAbout,
  onLoginSuccess,
}: LoginPageProps) {
  const { login } = useAuth();
  const { i18n } = useTranslation();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const isEn = i18n.language === "en";

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const result = login(username, password, remember);
    if (!result.ok) {
      setError(
        result.error ||
          (isEn
            ? "Invalid username or password."
            : "Tên đăng nhập hoặc mật khẩu chưa chính xác.")
      );
      return;
    }
    onLoginSuccess?.();
  };

  return (
    <div className="login-page">
      <div className="login-topbar">
        <span className="login-brand">CÔ THANH PHƯƠNG • ENGLISH</span>
        <div className="login-topbar-actions">
          {onOpenTeacherAbout && (
            <button
              type="button"
              className="login-intro-nav-btn"
              onClick={onOpenTeacherAbout}
            >
              {isEn ? "About Dr. Thanh Phuong" : "Giới thiệu Cô Thanh Phương"}
            </button>
          )}
          <div className="login-lang-switch">
            <button
              type="button"
              className={i18n.language === "en" ? "is-active" : ""}
              onClick={() => i18n.changeLanguage("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={i18n.language === "vi" ? "is-active" : ""}
              onClick={() => i18n.changeLanguage("vi")}
            >
              VI
            </button>
          </div>
        </div>
      </div>

      <main className="login-shell">
        <section className="login-card" aria-labelledby="login-heading">
          <span className="login-kicker">
            {isEn
              ? "DR. THANH PHUONG • GRADE 3 TO UNI, IELTS, TOEIC, B2"
              : "CÔ THANH PHƯƠNG • LUYỆN THI LỚP 3 → ĐH, IELTS, TOEIC, B2"}
          </span>
          <h1 id="login-heading" className="login-title">
            {isEn ? "Sign in to Exam Prep" : "Đăng nhập hệ thống ôn thi"}
          </h1>
          <p className="login-subtitle">
            {isEn
              ? "Enter the username and password provided by Dr. Thanh Phuong (Ph.D., Senior Lecturer • Deputy Director, Center for Foreign Languages & International Training Cooperation - EPU) to access Reading & Listening tests."
              : "Nhập tài khoản và mật khẩu được cấp bởi Cô Thanh Phương (TS, Giảng viên chính • Phó Giám đốc Trung tâm Ngoại ngữ và Liên kết đào tạo quốc tế - ĐH Điện lực) để làm các bộ đề Reading & Listening."}
          </p>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="login-field">
              <label htmlFor="login-username">
                {isEn ? "Username" : "Tên đăng nhập"}
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                placeholder={isEn ? "Enter username..." : "Nhập tên đăng nhập..."}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError("");
                }}
              />
            </div>

            <div className="login-field">
              <label htmlFor="login-password">
                {isEn ? "Password" : "Mật khẩu"}
              </label>
              <div className="login-password-wrap">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder={isEn ? "Enter password..." : "Nhập mật khẩu..."}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                />
                <button
                  type="button"
                  className="login-toggle-pw"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? isEn
                        ? "Hide password"
                        : "Ẩn mật khẩu"
                      : isEn
                        ? "Show password"
                        : "Hiện mật khẩu"
                  }
                >
                  {showPassword ? (isEn ? "Hide" : "Ẩn") : isEn ? "Show" : "Hiện"}
                </button>
              </div>
            </div>

            <label className="login-remember">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              <span>
                {isEn ? "Keep me signed in on this device" : "Ghi nhớ đăng nhập trên thiết bị này"}
              </span>
            </label>

            {error && (
              <div className="login-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="login-submit-btn">
              {isEn ? "Sign in" : "Đăng nhập"}
            </button>
          </form>

          <p className="login-footer-note">
            {isEn ? (
              <>
                Need an account or course details? Hotline:{" "}
                <strong>0988.770.669</strong> (Dr. Thanh Phuong) •{" "}
                <strong>0822.925.999</strong> (Ms. Phuong Anh)
              </>
            ) : (
              <>
                Chưa có tài khoản hoặc cần tư vấn lớp học? Liên hệ:{" "}
                <strong>0988.770.669</strong> (Cô Thanh Phương) •{" "}
                <strong>0822.925.999</strong> (Cô Phương Anh)
              </>
            )}
          </p>

          {onOpenTeacherAbout && (
            <button
              type="button"
              className="login-teacher-link-btn"
              onClick={onOpenTeacherAbout}
            >
              {isEn
                ? "View Dr. Thanh Phuong Profile & Campuses →"
                : "Xem trang Giới thiệu Cô Thanh Phương & Địa điểm học →"}
            </button>
          )}
        </section>
      </main>
    </div>
  );
}
