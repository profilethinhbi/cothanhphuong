import { createBrowserRouter, Navigate } from "react-router-dom";

import MainLayout from "@/app/layout/MainLayout";
import AdminUsersPage from "@/features/auth/AdminUsersPage";
import { useAuth } from "@/features/auth/authContext";
import PublicationsPage from "@/pages/publications/PublicationsPage";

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
      element: <MainLayout />,
      children: [
        {
          index: true,
          element: <PublicationsPage />,
        },
        {
          path: "admin",
          element: <AdminRoute />,
        },
        {
          path: "publications",
          element: <Navigate to="/" replace />,
        },
        {
          path: "exam-prep",
          element: <Navigate to="/" replace />,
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
