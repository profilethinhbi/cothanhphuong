import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useAuth } from "./authContext";
import "./LoginPage.css";

export default function LoginPage() {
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
    }
  };

  return (
    <div className="login-page">
      <div className="login-topbar">
        <span className="login-brand">AT • EXAM PREP</span>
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

      <main className="login-shell">
        <section className="login-card" aria-labelledby="login-heading">
          <span className="login-kicker">
            {isEn ? "PRIVATE ACCESS • B2 PRACTICE" : "KHU VỰC ÔN THI RIÊNG"}
          </span>
          <h1 id="login-heading" className="login-title">
            {isEn ? "Sign in to Exam Prep" : "Đăng nhập hệ thống ôn thi"}
          </h1>
          <p className="login-subtitle">
            {isEn
              ? "Enter the username and password provided by the administrator to access Reading & Listening tests."
              : "Nhập tài khoản và mật khẩu được cấp để vào làm các bộ đề Reading & Listening."}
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
            {isEn
              ? "Need an account? Contact your administrator to get login credentials."
              : "Chưa có tài khoản? Liên hệ quản trị viên để được cấp tài khoản và mật khẩu."}
          </p>
        </section>
      </main>
    </div>
  );
}
