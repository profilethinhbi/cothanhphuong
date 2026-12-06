import { createBrowserRouter, Navigate } from "react-router-dom";

import MainLayout from "@/app/layout/MainLayout";
import PublicationsPage from "@/pages/publications/PublicationsPage";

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
