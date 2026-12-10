import { createBrowserRouter, Navigate, useLocation, useNavigate } from "react-router-dom";

import MainLayout from "@/app/layout/MainLayout";
import AdminUsersPage from "@/features/auth/AdminUsersPage";
import { useAuth } from "@/features/auth/authContext";
import LoginPage from "@/features/auth/LoginPage";
import TeacherAboutPage from "@/pages/about-teacher/TeacherAboutPage";
import MockExamPage from "@/pages/mock-exam/MockExamPage";
import PublicationsPage from "@/pages/publications/PublicationsPage";

// eslint-disable-next-line react-refresh/only-export-components
function RootGate() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (user) {
    return <MainLayout />;
  }

  if (location.pathname === "/gioi-thieu") {
    return <TeacherAboutPage onBackToLogin={() => navigate("/")} />;
  }

  return (
    <LoginPage
      onOpenTeacherAbout={() => navigate("/gioi-thieu")}
      onLoginSuccess={() => navigate("/", { replace: true })}
    />
  );
}

// eslint-disable-next-line react-refresh/only-export-components
function AdminRoute() {
  const { user } = useAuth();
  return user?.role === "admin" ? (
    <AdminUsersPage />
  ) : (
    <Navigate to="/" replace />
  );
}

export const router = createBrowserRouter(
  [
    {
      path: "/",
      element: <RootGate />,
      children: [
        {
          index: true,
          element: <TeacherAboutPage />,
        },
        {
          path: "on-thi",
          element: <PublicationsPage />,
        },
        {
          path: "thi-thu",
          element: <MockExamPage />,
        },
        {
          path: "gioi-thieu",
          element: <Navigate to="/" replace />,
        },
        {
          path: "admin",
          element: <AdminRoute />,
        },
        {
          path: "publications",
          element: <Navigate to="/on-thi" replace />,
        },
        {
          path: "exam-prep",
          element: <Navigate to="/on-thi" replace />,
        },
        {
          path: "*",
          element: <Navigate to="/" replace />,
        },
      ],
    },
  ],
  {
    basename: "/",
  }
);
