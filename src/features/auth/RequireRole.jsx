import { hasRole, useAuth } from "./AuthContext";

/**
 * Conditionally render children only if the current user's role meets `min`.
 *
 * Usage:
 *   <RequireRole min="admin">
 *     <ExportButton />
 *   </RequireRole>
 *
 * Renders nothing when the user is unauthenticated or under-privileged.
 * Use `fallback` for a visible "requires admin" explainer where that makes
 * UX sense — most of the time, silently hiding the control is right.
 *
 * Mirrors backend `require_role` in `app/core/dependencies.py`: if the gate
 * here fails, a request the user tried to force anyway would 403 at the
 * backend. The two keep the same answer.
 */
export default function RequireRole({ min, children, fallback = null }) {
  const { user } = useAuth();
  if (!user) return fallback;
  return hasRole(user.role, min) ? children : fallback;
}
