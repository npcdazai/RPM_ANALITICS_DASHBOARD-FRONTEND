import { Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { Provider as ReduxProvider } from "react-redux";
import { store } from "@/app/store";
import { Toaster } from "react-hot-toast";
import { createQueryClient } from "@/lib/queryClient";
import { AuthProvider } from "@/features/auth/AuthContext";
import ProtectedRoute from "@/features/auth/ProtectedRoute";
import LoginPage from "@/features/auth/LoginPage";
import { CreatePasswordPage, ResetPasswordPage } from "@/features/auth/PasswordPages";
import Layout from "@/components/Layout";
import LoadingSpinner from "@/components/LoadingSpinner";
import { APP_ROUTES } from "./routes";

const queryClient = createQueryClient();

export default function App() {
  return (
    <ReduxProvider store={store}>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
        <BrowserRouter>
          <Suspense fallback={<LoadingSpinner />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/auth/create-password" element={<CreatePasswordPage />} />
              <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<Layout />}>
                  {APP_ROUTES.map(({ path, Component }) => (
                    // key={path}: pages sharing one component (all 25 intel pages use
                    // IntelPage) remount on navigation, so the next page starts with a
                    // loader instead of the previous page's data and local form state.
                    <Route key={path} path={path} element={<Component key={path} />} />
                  ))}
                </Route>
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
    </ReduxProvider>
  );
}
