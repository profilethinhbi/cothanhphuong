import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import "./TeacherAboutPage.css";

interface TeacherAboutPageProps {
  onBackToLogin?: () => void;
}

export default function TeacherAboutPage({ onBackToLogin }: TeacherAboutPageProps) {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const isEn = i18n.language === "en";

  const handleGoPractice = () => {
    if (onBackToLogin) {
      onBackToLogin();
    } else {
      navigate("/on-thi");
    }
  };

  return (
    <div className={`teacher-page ${onBackToLogin ? "teacher-page--standalone" : ""}`}>
      {onBackToLogin && (
        <div className="teacher-standalone-bar">
          <span className="teacher-standalone-brand">CÔ THANH PHƯƠNG • ENGLISH</span>
          <div className="teacher-standalone-right">
            <div className="teacher-lang-switch">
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
            <button
              type="button"
              className="teacher-btn teacher-btn--primary"
              onClick={onBackToLogin}
            >
              {isEn ? "← Sign in to Practice" : "← Đăng nhập Ôn thi"}
            </button>
          </div>
        </div>
      )}

      <div className="teacher-container">
        {/* Hero Card */}
        <section className="teacher-hero" aria-labelledby="teacher-heading">
          <div className="teacher-hero-photo-col">
            <div className="teacher-photo-frame">
              <img
                src="/images/co-thanh-phuong.jpg"
                alt="Cô Thanh Phương — Giảng viên Tiếng Anh"
                className="teacher-photo"
              />
            </div>
            <div className="teacher-badge-row">
              <span className="teacher-pill teacher-pill--gold">
                {isEn ? "Ph.D. • Senior Lecturer" : "Tiến sĩ • Giảng viên chính"}
              </span>
              <span className="teacher-pill teacher-pill--dark">
                {isEn ? "29 Years Experience" : "29 năm kinh nghiệm"}
              </span>
            </div>
          </div>

          <div className="teacher-hero-info-col">
            <span className="teacher-kicker">
              {isEn
                ? "ENGLISH EXAM PREPARATION • PRIMARY TO UNIVERSITY, A1 - B2, TOEIC, IELTS"
                : "LUYỆN THI TIẾNG ANH • TỪ TIỂU HỌC - ĐẠI HỌC, A1 - B2, TOEIC, IELTS"}
            </span>
            <h1 id="teacher-heading" className="teacher-title">
              {isEn ? "Dr. Thanh Phuong" : "Cô Thanh Phương"}
            </h1>
            <p className="teacher-position">
              {isEn
                ? "Deputy Director, Center for Foreign Languages and International Training Cooperation — Electric Power University (EPU)"
                : "Phó Giám đốc Trung tâm Ngoại ngữ và liên kết đào tạo quốc tế — Trường Đại học Điện lực"}
            </p>
            <p className="teacher-lead">
              {isEn
                ? "With 29 years of English teaching experience, Dr. Thanh Phuong directly authors exclusive curricula and guides students to top exam results from Primary School to University, A1 - B2, TOEIC, and IELTS."
                : "Với 29 năm kinh nghiệm giảng dạy Tiếng Anh, cô trực tiếp biên soạn giáo trình độc quyền và dẫn dắt học sinh, sinh viên chinh phục các kỳ thi từ Tiểu học - Đại học, A1 - B2, TOEIC và IELTS."}
            </p>

            {/* Quick KPI metrics from poster */}
            <div className="teacher-metrics-grid">
              <div className="teacher-metric-card">
                <strong>29</strong>
                <span>{isEn ? "Years of teaching" : "Năm giảng dạy Tiếng Anh"}</span>
              </div>
              <div className="teacher-metric-card">
                <strong>40</strong>
                <span>{isEn ? "Research papers" : "Bài báo NCKH"}</span>
              </div>
              <div className="teacher-metric-card">
                <strong>3</strong>
                <span>{isEn ? "Published books" : "Cuốn sách đã xuất bản"}</span>
              </div>
              <div className="teacher-metric-card">
                <strong>6</strong>
                <span>{isEn ? "Exam prep book volumes" : "Tập sách chuyên đề & luyện đề"}</span>
              </div>
            </div>

            <div className="teacher-hero-actions">
              <button
                type="button"
                className="teacher-btn teacher-btn--primary"
                onClick={handleGoPractice}
              >
                {onBackToLogin
                  ? isEn
                    ? "Sign in to Online Exam Prep"
                    : "Đăng nhập làm đề Ôn thi Online"
                  : isEn
                    ? "Go to Online Exam Prep"
                    : "Vào làm đề Ôn thi Online"}
              </button>
              <a href="tel:0988770669" className="teacher-btn teacher-btn--outline">
                ☎ 0988.770.669 ({isEn ? "Ms. Thanh Phuong" : "Cô Thanh Phương"})
              </a>
            </div>
          </div>
        </section>

        {/* Research & Publications + Curriculum Grid */}
        <div className="teacher-main-grid">
          <section className="teacher-card" aria-labelledby="research-heading">
            <span className="teacher-card-kicker">
              {isEn ? "ACADEMIC CREDENTIALS" : "CÔNG TRÌNH NGHIÊN CỨU KHOA HỌC"}
            </span>
            <h2 id="research-heading" className="teacher-card-title">
              {isEn
                ? "Academic Research & Publications"
                : "Học vị, kinh nghiệm & công trình NCKH"}
            </h2>
            <ul className="teacher-check-list">
              <li>
                <strong>
                  {isEn
                    ? "University Educator & Academic Leader"
                    : "Cán bộ giảng dạy & quản lý đào tạo"}
                </strong>{" "}
                —{" "}
                {isEn
                  ? "Electric Power University (EPU)."
                  : "Trường Đại học Điện lực."}
              </li>
              <li>
                <strong>
                  {isEn ? "29 years of teaching seniority" : "29 năm thâm niên đứng lớp"}
                </strong>{" "}
                —{" "}
                {isEn
                  ? "guiding students across school grades, university entrance, and international certificates."
                  : "trực tiếp giảng dạy và luyện thi Tiếng Anh qua nhiều cấp học."}
              </li>
              <li>
                <strong>40 {isEn ? "research articles" : "bài báo khoa học"}</strong>{" "}
                {isEn
                  ? "on English teaching methodology, quality management, quality accreditation, and education."
                  : "về các lĩnh vực Phương pháp giảng dạy Tiếng Anh, Quản lý chất lượng, Kiểm định chất lượng, giáo dục..."}
              </li>
              <li>
                <strong>
                  2 {isEn ? "university-level research projects" : "đề tài cấp trường"}
                </strong>{" "}
                {isEn ? "on English language education." : "về Tiếng Anh."}
              </li>
              <li>
                <strong>3 {isEn ? "published books" : "cuốn sách (đã xuất bản)"}</strong>.
              </li>
              <li>
                <strong>
                  6{" "}
                  {isEn
                    ? "comprehensive book series"
                    : "tập sách tổng hợp chuyên đề, chủ đề, đề luyện thi Tiếng Anh"}
                </strong>{" "}
                {isEn
                  ? "tailored for Primary, Secondary, High School, and IELTS."
                  : "cho từng bậc Tiểu học, THCS, THPT, IELTS."}
              </li>
            </ul>
          </section>

          <section className="teacher-card" aria-labelledby="curriculum-heading">
            <span className="teacher-card-kicker">
              {isEn ? "CURRICULUM & METHODOLOGY" : "TÀI LIỆU ĐỘC QUYỀN & PHƯƠNG PHÁP"}
            </span>
            <h2 id="curriculum-heading" className="teacher-card-title">
              {isEn
                ? "Exclusive Study Materials & Modern Classroom"
                : "Tài liệu cập nhật & môi trường học tập"}
            </h2>
            <p className="teacher-card-intro">
              {isEn
                ? "Exclusive, regularly updated materials closely following each Unit of the new textbooks, workbooks, and latest national and international exam formats:"
                : "Tài liệu cập nhật, độc quyền bám sát theo từng Unit chương trình SGK mới, sách BT và mẫu đề thi mới toàn quốc và quốc tế:"}
            </p>

            <div className="teacher-chip-cloud">
              <span className="teacher-skill-chip">{isEn ? "Vocabulary" : "Từ vựng"}</span>
              <span className="teacher-skill-chip">{isEn ? "Grammar" : "Ngữ pháp"}</span>
              <span className="teacher-skill-chip">{isEn ? "Pronunciation" : "Phát âm"}</span>
              <span className="teacher-skill-chip">
                {isEn
                  ? "4 Skills: Listening, Speaking, Reading, Writing"
                  : "4 kỹ năng: Nghe, Nói, Đọc, Viết"}
              </span>
              <span className="teacher-skill-chip">
                {isEn ? "Interactive learning games..." : "Trò chơi tương tác..."}
              </span>
            </div>

            <ul className="teacher-check-list teacher-check-list--compact">
              <li>
                <strong>
                  {isEn
                    ? "Mid-term & final term practice exams"
                    : "Đề ôn giữa kỳ, cuối học kỳ"}
                </strong>{" "}
                {isEn
                  ? "and intensive Primary to University, entrance exams, A1 - B2, TOEIC & IELTS prep."
                  : "cùng hệ thống đề luyện thi từ Tiểu học - Đại học, chuyển cấp, A1 - B2, TOEIC, IELTS."}
              </li>
              <li>
                <strong>
                  {isEn ? "Modern teaching methods:" : "Phương pháp giảng dạy hiện đại:"}
                </strong>{" "}
                {isEn
                  ? "slides, audio, video — clear, intuitive, and scientific."
                  : "kết hợp slides, audio, video — dễ hiểu, bài bản, khoa học."}
              </li>
              <li>
                <strong>{isEn ? "Well-equipped classrooms:" : "Phòng học hiện đại:"}</strong>{" "}
                {isEn
                  ? "TV, projector, and air conditioning."
                  : "trang bị đầy đủ TV, máy chiếu, điều hòa."}
              </li>
            </ul>
          </section>
        </div>

        {/* Contact & Locations */}
        <section className="teacher-contact-card" aria-labelledby="contact-heading">
          <div className="teacher-contact-head">
            <div>
              <span className="teacher-card-kicker">
                {isEn ? "ENROLLMENT & CAMPUSES" : "LIÊN HỆ TƯ VẤN & ĐỊA ĐIỂM LỚP HỌC"}
              </span>
              <h2 id="contact-heading" className="teacher-card-title">
                {isEn
                  ? "Direct Hotline & Hanoi Study Campuses"
                  : "Đăng ký học & Hệ thống cơ sở tại Hà Nội"}
              </h2>
            </div>
          </div>

          <div className="teacher-contact-grid">
            <div className="teacher-contact-box">
              <span className="teacher-box-label">
                {isEn ? "Phone Hotline" : "Điện thoại tư vấn"}
              </span>
              <a href="tel:0988770669" className="teacher-phone-row">
                <strong>0988.770.669</strong>
                <span>{isEn ? "(Dr. Thanh Phuong)" : "(Cô Thanh Phương)"}</span>
              </a>
              <a href="tel:0822925999" className="teacher-phone-row">
                <strong>0822.925.999</strong>
                <span>{isEn ? "(Ms. Phuong Anh)" : "(Cô Phương Anh)"}</span>
              </a>
            </div>

            <div className="teacher-contact-box">
              <span className="teacher-box-label">Cơ sở 1 (CS1)</span>
              <p className="teacher-address">
                Phòng 402, CT1C, TP Giao lưu, Phạm Văn Đồng, Phường Phú Diễn, HN.
              </p>
            </div>

            <div className="teacher-contact-box">
              <span className="teacher-box-label">Cơ sở 2 (CS2)</span>
              <p className="teacher-address">
                SN 20, Ngõ 158/51, Nguyễn Khánh Toàn, Phường Nghĩa Đô, HN.{" "}
                <em>(Gần Trường THPT Cầu Giấy)</em>.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
