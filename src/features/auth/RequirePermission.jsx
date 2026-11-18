import { hasPermission, useAuth } from "./AuthContext";

/**
 * Conditionally render children only if the current user's group grants
 * `needs`. Mirror of `<RequireRole>` — RequireRole gates administrative
 * surfaces, this gates dashboard-page access.
 *
 * Usage:
 *   <RequirePermission needs="dash.fees">
 *     <FeesCard />
 *   </RequirePermission>
 *
 * Renders `fallback` (default null) when the user lacks the permission.
 * Mirrors backend `require_permission` in `app/core/dependencies.py`: if
 * this gate denies the render and the user forces the URL anyway, the
 * backend returns 403 with the same answer.
 */
export default function RequirePermission({ needs, children, fallback = null }) {
  const { user } = useAuth();
  if (!user) return fallback;
  return hasPermission(user, needs) ? children : fallback;
}
