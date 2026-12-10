import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { useAuth } from "@/features/auth/authContext";
import "./NavBar.css";

const NAV_LINKS = [
  { to: "/", label: "aboutTeacher" },
  { to: "/on-thi", label: "publications" },
  { to: "/thi-thu", label: "mockExam" },
];

export default function NavBar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const navLinks =
    user?.role === "admin"
      ? [...NAV_LINKS, { to: "/admin", label: "admin" }]
      : NAV_LINKS;

  useEffect(() => {
    const scrollEl = document.querySelector(".main-content") as HTMLElement | null;
    if (!scrollEl) return;

    const onScroll = () => {
      setScrolled(scrollEl.scrollTop > 16);

      const { scrollHeight, clientHeight, scrollTop } = scrollEl;
      const max = scrollHeight - clientHeight;
      setProgress(max > 0 ? Math.min(100, (scrollTop / max) * 100) : 0);
    };

    onScroll();
    scrollEl.addEventListener("scroll", onScroll);
    return () => scrollEl.removeEventListener("scroll", onScroll);
  }, []);

  const changeLanguage = (lng: string) => {
    i18n.changeLanguage(lng);
    setOpen(false);
  };

  return (
    <header className={`nav-bar ${scrolled ? "nav-bar--scrolled" : ""}`}>
      <div className="nav-bar__inner">
        <NavLink
          to="/"
          className="nav-bar__logo"
          onClick={() => setOpen(false)}
        >
          Cô Thanh Phương
        </NavLink>

        <nav className={`nav-bar__links ${open ? "nav-bar__links--open" : ""}`}>
          {navLinks.map((link, i) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              style={{ animationDelay: `${i * 40}ms` }}
              className={({ isActive }) =>
                `nav-bar__link ${isActive ? "nav-bar__link--active" : ""}`
              }
              onClick={() => setOpen(false)}
            >
              {t(link.label)}
            </NavLink>
          ))}
        </nav>

        <div className="nav-bar__lang">
          <button
            className={`nav-bar__lang-btn ${
              i18n.language === "en" ? "nav-bar__lang-btn--active" : ""
            }`}
            onClick={() => changeLanguage("en")}
          >
            EN
          </button>
          <button
            className={`nav-bar__lang-btn ${
              i18n.language === "vi" ? "nav-bar__lang-btn--active" : ""
            }`}
            onClick={() => changeLanguage("vi")}
          >
            VI
          </button>
        </div>

        {user && (
          <div className="nav-bar__user">
            <span className="nav-bar__user-name" title={user.username}>
              {user.displayName}
            </span>
            <button
              type="button"
              className="nav-bar__logout-btn"
              onClick={() => {
                setOpen(false);
                logout();
              }}
            >
              {i18n.language === "en" ? "Logout" : "Đăng xuất"}
            </button>
          </div>
        )}

        <button
          className={`nav-bar__toggle ${open ? "nav-bar__toggle--open" : ""}`}
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      <div className="nav-bar__progress" style={{ width: `${progress}%` }} />
    </header>
  );
}
