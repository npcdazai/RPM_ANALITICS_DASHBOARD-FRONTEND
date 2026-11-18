import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AuthContext";
import LoadingSpinner from "@/components/LoadingSpinner";

export default function ProtectedRoute() {
  const { user, checking } = useAuth();
  // Wait for the stored token to be validated — redirecting first would bounce
  // a legitimately logged-in user to /login on every page load.
  if (checking) return <LoadingSpinner />;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
