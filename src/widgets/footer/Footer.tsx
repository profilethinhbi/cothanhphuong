import { Link } from "react-router-dom";

import "./Footer.css";

const currentYear = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-row">
        <div className="footer-identity">
          <div className="footer-avatar-wrap">
            <span className="footer-monogram">TP</span>
          </div>
          <div className="footer-name-block">
            <span className="footer-name">Cô Thanh Phương</span>
            <span className="footer-sep">·</span>
            <span className="footer-role">
              TS, GVC • Phó GĐ TT Ngoại ngữ &amp; LKĐT Quốc tế (ĐH Điện lực)
            </span>
          </div>
        </div>

        <div className="footer-divider" />

        <a href="tel:0988770669" className="footer-contact-link">
          0988.770.669 (Cô Thanh Phương)
        </a>

        <a href="tel:0822925999" className="footer-contact-link">
          0822.925.999 (Cô Phương Anh)
        </a>

        <Link to="/" className="footer-contact-link">
          Giới thiệu &amp; Cơ sở học
        </Link>

        <Link to="/on-thi" className="footer-contact-link">
          Vào Ôn thi →
        </Link>

        <Link to="/thi-thu" className="footer-contact-link">
          Thi thử 2 kỹ năng →
        </Link>

        <p className="footer-copy">© {currentYear} Cô Thanh Phương</p>
      </div>
    </footer>
  );
}
