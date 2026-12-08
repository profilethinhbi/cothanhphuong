import "./Footer.css";

const currentYear = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-row">
        <div className="footer-identity">
          <div className="footer-avatar-wrap">
            <span className="footer-monogram">B2</span>
          </div>
          <div className="footer-name-block">
            <span className="footer-name">Ôn thi Tiếng Anh B2</span>
            <span className="footer-sep">·</span>
            <span className="footer-role">Reading &amp; Listening (Parts 1–4)</span>
          </div>
        </div>

        <p className="footer-copy">© {currentYear} Exam Prep</p>
      </div>
    </footer>
  );
}
