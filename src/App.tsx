import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";

import { router } from "@/app/routes";
import { AuthProvider, useAuth } from "@/features/auth/authContext";
import LoginPage from "@/features/auth/LoginPage";
import { DEFAULT_TITLE, HIDDEN_TITLE } from "@/shared/constants/title";

function AuthGate() {
  const { user } = useAuth();
  return user ? <RouterProvider router={router} /> : <LoginPage />;
}

function App() {
  useEffect(() => {
    document.title = DEFAULT_TITLE;

    const handleVisibilityChange = () => {
      document.title = document.hidden ? HIDDEN_TITLE : DEFAULT_TITLE;
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}

export default App;
