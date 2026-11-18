import { useMemo, useState } from "react";
import { KeyRound, Loader2, LogOut, Plus, UserCog, UserPlus } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/components/Modal";
import PasswordField from "../components/PasswordField";
import {
  useCreateUser,
  useForceLogout,
  useGroups,
  useSetUserDisabled,
  useSetUserGroup,
  useSetUserPassword,
  useSetUserRole,
  useUsers,
} from "../api";
import { useAuth } from "@/features/auth/AuthContext";

const ROLES = ["viewer", "admin", "superadmin"];

/**
 * Users admin (Track 3 § E5).
 *
 * - List every DB-backed user, with their role and group.
 * - Add user: opens a modal with username / password (live policy checklist)
 *   / role / group. Password is hashed server-side via PBKDF2.
 * - Per-row controls: role dropdown, group dropdown, reset password,
 *   force logout (invalidates every outstanding JWT for that user), and
 *   disable/enable toggle.
 *
 * Route-level gate: `minRole: "superadmin"` in routes.jsx. Backend gate:
 * `require_role(Role.SUPERADMIN)` on every `/api/admin/*` endpoint.
 */
export default function UsersPage() {
  const usersQ = useUsers();
  const groupsQ = useGroups();
  const createMut = useCreateUser();
  const setGroupMut = useSetUserGroup();
  const setRoleMut = useSetUserRole();
  const setPwMut = useSetUserPassword();
  const setDisabledMut = useSetUserDisabled();
  const forceLogoutMut = useForceLogout();
  const { user: currentUser } = useAuth();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    username: "",
    password: "",
    role: "viewer",
    group_id: "",
  });

  // Reset-password modal state.
  const [pwModal, setPwModal] = useState(null); // { user } | null
  const [pwValue, setPwValue] = useState("");

  const users = usersQ.data ?? [];
  const groups = groupsQ.data ?? [];

  const groupById = useMemo(
    () => Object.fromEntries(groups.map((g) => [g.id, g])),
    [groups],
  );

  const resetForm = () =>
    setForm({ username: "", password: "", role: "viewer", group_id: "" });

  async function submit(e) {
    e.preventDefault();
    if (form.username.trim().length < 1) {
      toast.error("Username is required");
      return;
    }
    // The server is the real policy gate; this catches the easy case.
    if (form.password.length < 10) {
      toast.error("Password must be at least 10 characters");
      return;
    }
    try {
      await createMut.mutateAsync({
        username: form.username.trim(),
        password: form.password,
        role: form.role,
        // Empty string → null (unassigned).
        group_id: form.group_id === "" ? null : Number(form.group_id),
      });
      toast.success(`Created ${form.username.trim()}`);
      resetForm();
      setShowForm(false);
    } catch (e) {
      const msg =
        e?.response?.status === 409
          ? "That username already exists."
          : e?.response?.data?.detail || "Create failed.";
      toast.error(msg);
    }
  }

  async function reassign(userId, nextGroupId) {
    try {
      await setGroupMut.mutateAsync({
        userId,
        groupId: nextGroupId === "" ? null : Number(nextGroupId),
      });
      toast.success("Group updated");
    } catch (e) {
      const msg = e?.response?.data?.detail || "Reassign failed.";
      toast.error(msg);
    }
  }

  async function changeRole(userId, nextRole) {
    try {
      await setRoleMut.mutateAsync({ userId, role: nextRole });
      toast.success("Role updated");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Role change failed.");
    }
  }

  function openPasswordModal(u) {
    setPwValue("");
    setPwModal({ user: u });
  }

  async function submitPasswordReset(e) {
    e?.preventDefault?.();
    if (pwValue.length < 10) {
      toast.error("Password must be at least 10 characters");
      return;
    }
    try {
      await setPwMut.mutateAsync({ userId: pwModal.user.id, password: pwValue });
      toast.success(`Password reset for ${pwModal.user.username}`);
      setPwModal(null);
      setPwValue("");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Reset failed.");
    }
  }

  async function toggleDisabled(u) {
    const next = !u.disabled;
    try {
      await setDisabledMut.mutateAsync({ userId: u.id, disabled: next });
      toast.success(next ? "User disabled" : "User enabled");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed.");
    }
  }

  async function forceLogout(u) {
    try {
      await forceLogoutMut.mutateAsync({ userId: u.id });
      toast.success(`${u.username} signed out of all sessions`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Force-logout failed.");
    }
  }

  if (usersQ.isLoading || groupsQ.isLoading) {
    return (
      <div className="flex items-center gap-3 p-8 text-gray-500">
        <Loader2 className="w-5 h-5 animate-spin" />
        Loading users…
      </div>
    );
  }

  const error = usersQ.error || groupsQ.error;
  if (error) {
    return (
      <div className="m-6 p-4 bg-red-50 text-red-700 rounded-xl border border-red-100">
        {error?.response?.status === 403
          ? "You need the superadmin role to view this page."
          : "Could not load users. Please try again."}
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-[1100px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
            <UserCog className="w-5 h-5 text-primary-700" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-gray-900">Users</h1>
            <p className="text-sm text-gray-500">
              {users.length} user{users.length === 1 ? "" : "s"}. Signed in as{" "}
              <span className="font-medium">{currentUser?.username}</span>.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-accent-700 text-white font-medium hover:bg-accent-800"
        >
          {showForm ? <UserPlus className="w-4 h-4 rotate-45" /> : <Plus className="w-4 h-4" />}
          {showForm ? "Cancel" : "Add user"}
        </button>
      </div>

      {/* Add user form */}
      {showForm && (
        <form
          onSubmit={submit}
          className="bg-white rounded-2xl border border-gray-100 p-5 mb-6 space-y-4"
        >
          <h2 className="font-semibold text-gray-900 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-accent-700" />
            New user
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Username
              </label>
              <input
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none text-sm"
                placeholder="rishi"
                autoFocus
              />
            </div>
            <div>
              <PasswordField
                value={form.password}
                onChange={(v) => setForm({ ...form, password: v })}
                username={form.username}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Role
              </label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none text-sm bg-white"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-gray-400 mt-1">
                Role gates admin features. Dashboard-page access is controlled by group.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Group
              </label>
              <select
                value={form.group_id}
                onChange={(e) => setForm({ ...form, group_id: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none text-sm bg-white"
              >
                <option value="">— unassigned (empty sidebar) —</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="text-sm px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMut.isPending}
              className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-accent-700 text-white font-medium hover:bg-accent-800 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {createMut.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Create user
            </button>
          </div>
        </form>
      )}

      {/* Users table */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500">
            <tr>
              <th className="text-left px-4 py-3">Username</th>
              <th className="text-left px-4 py-3">Role</th>
              <th className="text-left px-4 py-3">Group</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-gray-400">
                  No DB-backed users yet. The env-fallback user still works until
                  you create one here.
                </td>
              </tr>
            )}
            {users.map((u) => {
              const isSelf = u.username === currentUser?.username;
              return (
                <tr key={u.id} className="border-b border-gray-50 last:border-0">
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {u.username}
                    {isSelf && (
                      <span className="ml-2 text-[10px] uppercase tracking-wider text-gray-400">
                        you
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      onChange={(e) => changeRole(u.id, e.target.value)}
                      disabled={setRoleMut.isPending}
                      className="text-sm px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.group_id ?? ""}
                      onChange={(e) => reassign(u.id, e.target.value)}
                      disabled={setGroupMut.isPending}
                      className="text-sm px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none"
                    >
                      <option value="">— unassigned —</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    {u.disabled ? (
                      <span className="text-xs text-red-600">disabled</span>
                    ) : (
                      <span className="text-xs text-emerald-600">active</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openPasswordModal(u)}
                        disabled={setPwMut.isPending}
                        className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        title="Reset password"
                      >
                        <KeyRound className="w-3 h-3" />
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => forceLogout(u)}
                        disabled={forceLogoutMut.isPending || isSelf}
                        className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border border-amber-200 text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                        title={isSelf ? "You can't force-logout yourself" : "Revoke all sessions for this user"}
                      >
                        <LogOut className="w-3 h-3" />
                        Logout
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleDisabled(u)}
                        disabled={setDisabledMut.isPending || isSelf}
                        className={`text-xs px-2.5 py-1.5 rounded-md border disabled:opacity-50 ${
                          u.disabled
                            ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            : "border-red-200 text-red-700 hover:bg-red-50"
                        }`}
                        title={isSelf ? "You can't disable yourself" : u.disabled ? "Enable" : "Disable"}
                      >
                        {u.disabled ? "Enable" : "Disable"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Reset-password modal */}
      <Modal
        open={pwModal !== null}
        title={pwModal ? `Reset password — ${pwModal.user.username}` : ""}
        onClose={() => {
          setPwModal(null);
          setPwValue("");
        }}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setPwModal(null);
                setPwValue("");
              }}
              className="text-sm px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submitPasswordReset}
              disabled={setPwMut.isPending || pwValue.length < 10}
              className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-accent-700 text-white font-medium hover:bg-accent-800 disabled:opacity-50"
            >
              {setPwMut.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Reset password
            </button>
          </>
        }
      >
        <form onSubmit={submitPasswordReset}>
          <p className="text-xs text-gray-500 mb-3">
            The user will be signed out of every session and must sign in
            again with the new password.
          </p>
          <PasswordField
            value={pwValue}
            onChange={setPwValue}
            username={pwModal?.user?.username}
            autoFocus
          />
        </form>
      </Modal>
    </div>
  );
}
