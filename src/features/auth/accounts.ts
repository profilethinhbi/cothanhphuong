export interface ExamAccount {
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
 * Bạn có thể thêm, đổi mật khẩu hoặc đặt `active: false` để khoá tài khoản
 * ngay tại đây, sau đó commit & push lên GitHub để đồng bộ lên web.
 */
export const EXAM_ACCOUNTS: ExamAccount[] = [
  {
    username: "admin",
    password: "Admin@2026",
    displayName: "Quản trị viên",
    role: "admin",
    active: true,
  },
  {
    username: "hocvien1",
    password: "123456",
    displayName: "Học viên 01",
    role: "student",
    active: true,
  },
];
