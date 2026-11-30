import { useCallback, useMemo, useState } from "react";
import { Copy, KeyRound, LayoutGrid, Loader2, LogOut, Pencil, Power, ShieldCheck, UserPlus } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/components/Modal";
import PagedDataTable from "@/components/table/PagedDataTable";
import { DEFAULT_MODULES, MODULES } from "@/lib/modules";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import Checklist from "../components/Checklist";
import {
  USERS_URL,
  useAssignRoles,
  useCreateUser,
  useForceLogout,
  useModuleCatalogue,
  useRoles,
  useSendResetLink,
  useSetModules,
  useUpdateUser,
} from "../rbacApi";
import { notifyError } from "@/lib/notify";

/**
 * Users admin (backend /api/auth/admin/*).
 *
 * Invite (email, name, roles, modules) emails a one-time set-password link.
 * Per row: edit profile, assign roles, allocate modules, email a
 * reset-password link, force logout, activate / deactivate.
 *
 * Controls render by permission (users.create / users.update /
 * roles.view). The backend re-checks every call, including "you cannot
 * grant a role with permissions you do not hold" and "keep one active Admin".
 */
const NO_PARAMS = {};
const inputCls =
  "w-full px-3 py-2.5 rounded-xl border border-gray-200 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none text-sm bg-white";
const labelCls = "block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5";

function StatusBadge({ status }) {
  const on = status === "Active";
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
      on ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>
      {status}
    </span>
  );
}

function RoleChips({ roles }) {
  if (!roles?.length) return <span className="text-xs text-gray-300">No role</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {roles.map((r) => (
        <span key={r.id} className="px-2 py-0.5 rounded-md bg-primary-50 text-primary-700 text-[11px] font-medium">
          {r.name}
        </span>
      ))}
    </div>
  );
}

function IconBtn({ title, onClick, children, danger }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick}
      className={`p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 ${danger ? "text-red-500" : "text-gray-500"}`}>
      {children}
    </button>
  );
}

/** Run a mutation; toast success/failure. Returns the result or null. */
async function run(fn, ok) {
  try {
    const out = await fn();
    if (ok) toast.success(ok);
    return out;
  } catch (e) {
    notifyError(e);
    return null;
  }
}

const fmtDate = (v) => (v ? new Date(v).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");

function LinkModal({ link, onClose }) {
  if (!link) return null;
  return (
    <Modal open title={link.title} onClose={onClose} size="md"
      footer={<button className="text-sm px-4 py-2 rounded-lg bg-accent-700 text-white" onClick={onClose}>Done</button>}>
      <p className="text-sm text-gray-600 mb-3">
        Email is not configured on the server, so the link was not sent. Share it with the user
        yourself. It works once and then expires.
      </p>
      <div className="flex gap-2">
        <input readOnly value={link.url} className={`${inputCls} font-mono text-xs`} onFocus={(e) => e.target.select()} />
        <button type="button" className="px-3 rounded-xl border border-gray-200 hover:bg-gray-50"
          onClick={() => navigator.clipboard?.writeText(link.url).then(() => toast.success("Copied"))}
          aria-label="Copy link"><Copy className="w-4 h-4" /></button>
      </div>
    </Modal>
  );
}

export default function UsersPage() {
  const { user: me } = useAuth();
  const canCreate = hasPermission(me, "users.create");
  const canUpdate = hasPermission(me, "users.update");
  const canSeeRoles = hasPermission(me, "roles.view");

  const rolesQ = useRoles(canSeeRoles);
  const modulesQ = useModuleCatalogue();
  const createMut = useCreateUser();
  const updateMut = useUpdateUser();
  const assignMut = useAssignRoles();
  const modulesMut = useSetModules();
  const resetMut = useSendResetLink();
  const logoutMut = useForceLogout();

  const [total, setTotal] = useState(0);
  const [modal, setModal] = useState(null); // {kind, user?}
  const [form, setForm] = useState({});
  const [link, setLink] = useState(null);

  const roleItems = useMemo(
    () => (rolesQ.data ?? []).map((r) => ({
      value: r.id, label: r.name, hint: `${r.permissions.length} permissions · ${r.user_count} users`,
    })),
    [rolesQ.data],
  );
  const moduleItems = useMemo(
    () => (modulesQ.data?.modules ?? MODULES).map((m) => ({
      value: m.key, label: m.label, hint: m.description, group: m.group,
    })),
    [modulesQ.data],
  );

  const open = useCallback((kind, user = null) => {
    setModal({ kind, user });
    if (kind === "invite") setForm({ email: "", name: "", roleIds: [], modules: [...DEFAULT_MODULES] });
    if (kind === "edit") setForm({ name: user.name || "", email: user.email || "" });
    if (kind === "roles") setForm({ roleIds: user.roles.map((r) => r.id) });
    if (kind === "modules") setForm({ modules: user.modules || [] });
  }, []);
  const close = () => setModal(null);

  const submitInvite = async (e) => {
    e.preventDefault();
    const out = await run(() => createMut.mutateAsync(form), `Invited ${form.email}`);
    if (!out) return;
    close();
    if (!out.email_sent && out.set_password_link) {
      setLink({ title: "Set-password link", url: out.set_password_link });
    }
  };

  const submitEdit = async (e) => {
    e.preventDefault();
    if (await run(() => updateMut.mutateAsync({ id: modal.user.id, ...form }), "User updated")) close();
  };

  const submitRoles = async () => {
    if (await run(() => assignMut.mutateAsync({ userId: modal.user.id, roleIds: form.roleIds }), "Roles updated")) close();
  };

  const submitModules = async () => {
    if (await run(() => modulesMut.mutateAsync({ id: modal.user.id, modules: form.modules }), "Modules updated")) close();
  };

  const sendReset = useCallback(async (u) => {
    const out = await run(() => resetMut.mutateAsync(u.id));
    if (!out) return;
    if (out.email_sent) toast.success(`Reset link emailed to ${u.email}`);
    else setLink({ title: `Reset-password link for ${u.email || u.username}`, url: out.reset_link });
  }, [resetMut]);

  const toggleStatus = useCallback(async (u) => {
    const next = u.status === "Active" ? "Inactive" : "Active";
    if (next === "Inactive" && !window.confirm(`Deactivate ${u.email || u.username}? They are signed out at once.`)) return;
    await run(() => updateMut.mutateAsync({ id: u.id, status: next }),
      next === "Active" ? "User activated" : "User deactivated");
  }, [updateMut]);

  const forceLogout = useCallback(async (u) => {
    if (!window.confirm(`Sign ${u.email || u.username} out of every session now?`)) return;
    await run(() => logoutMut.mutateAsync(u.id), "Session ended");
  }, [logoutMut]);

  const columns = useMemo(() => [
    {
      key: "username", label: "User", sortable: true,
      render: (_, u) => (
        <div className="min-w-0">
          <div className="font-medium text-gray-800 truncate">{u.name || u.username}</div>
          <div className="text-[11px] text-gray-400 truncate">{u.email || u.username}</div>
        </div>
      ),
    },
    { key: "roles", label: "Roles", sortable: true, render: (v) => <RoleChips roles={v} /> },
    {
      key: "modules", label: "Modules",
      render: (v) => <span className="text-xs text-gray-500" title={(v || []).join(", ")}>{(v || []).length} / {MODULES.length}</span>,
    },
    {
      key: "status", label: "Status", sortable: true,
      render: (v, u) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge status={v} />
          {!u.password_set && <span className="text-[10px] text-amber-600">invite pending</span>}
          {u.online && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Signed in" />}
        </div>
      ),
    },
    { key: "last_login_at", label: "Last login", sortable: true, render: (v) => <span className="text-xs text-gray-500">{fmtDate(v)}</span> },
    ...(canUpdate ? [{
      key: "_actions", label: "",
      render: (_, u) => (
        <div className="flex items-center gap-1 justify-end">
          <IconBtn title="Edit" onClick={() => open("edit", u)}><Pencil className="w-3.5 h-3.5" /></IconBtn>
          {canSeeRoles && <IconBtn title="Roles" onClick={() => open("roles", u)}><ShieldCheck className="w-3.5 h-3.5" /></IconBtn>}
          <IconBtn title="Modules" onClick={() => open("modules", u)}><LayoutGrid className="w-3.5 h-3.5" /></IconBtn>
          <IconBtn title="Send reset-password link" onClick={() => sendReset(u)}><KeyRound className="w-3.5 h-3.5" /></IconBtn>
          <IconBtn title="Force logout" onClick={() => forceLogout(u)}><LogOut className="w-3.5 h-3.5" /></IconBtn>
          {u.id !== me?.id && (
            <IconBtn title={u.status === "Active" ? "Deactivate" : "Activate"} danger={u.status === "Active"}
              onClick={() => toggleStatus(u)}><Power className="w-3.5 h-3.5" /></IconBtn>
          )}
        </div>
      ),
    }] : []),
  ], [canUpdate, canSeeRoles, me?.id, open, sendReset, forceLogout, toggleStatus]);

  const pending = createMut.isPending || updateMut.isPending || assignMut.isPending || modulesMut.isPending;
  const saveBtn = (label, onClick) => (
    <>
      <button type="button" onClick={close} className="text-sm px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50">Cancel</button>
      <button type={onClick ? "button" : "submit"} form={onClick ? undefined : "user-form"} onClick={onClick} disabled={pending}
        className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-accent-700 text-white font-medium hover:bg-accent-800 disabled:opacity-50">
        {pending && <Loader2 className="w-4 h-4 animate-spin" />}{label}
      </button>
    </>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Users</h1>
          <p className="text-sm text-gray-500">
            {total != null && <>{total} accounts · </>}roles decide what each user may do; modules decide which areas they see.
          </p>
        </div>
        {canCreate && (
          <button onClick={() => open("invite")}
            className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-accent-700 text-white font-medium hover:bg-accent-800">
            <UserPlus className="w-4 h-4" /> Invite user
          </button>
        )}
      </div>

      <PagedDataTable url={USERS_URL} params={NO_PARAMS} columns={columns} defaultSort="username"
        defaultDir="asc" searchable searchPlaceholder="Search name, email, role…" onTotal={setTotal} />

      <Modal open={modal?.kind === "invite"} title="Invite user" onClose={close} size="lg" footer={saveBtn("Send invite")}>
        <form id="user-form" onSubmit={submitInvite} className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className={labelCls}>Email</label>
              <input type="email" required autoFocus className={inputCls} value={form.email || ""}
                onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@company.com" /></div>
            <div><label className={labelCls}>Name</label>
              <input className={inputCls} value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          </div>
          {canSeeRoles && (
            <div><label className={labelCls}>Roles</label>
              <Checklist items={roleItems} value={form.roleIds || []} onChange={(v) => setForm({ ...form, roleIds: v })} /></div>
          )}
          <div><label className={labelCls}>Modules</label>
            <Checklist items={moduleItems} value={form.modules || []} onChange={(v) => setForm({ ...form, modules: v })} /></div>
          <p className="text-[11px] text-gray-400">The user gets a one-time link to set their password.</p>
        </form>
      </Modal>

      <Modal open={modal?.kind === "edit"} title={`Edit ${modal?.user?.email || modal?.user?.username || ""}`} onClose={close} size="md" footer={saveBtn("Save")}>
        <form id="user-form" onSubmit={submitEdit} className="space-y-3">
          <div><label className={labelCls}>Name</label>
            <input className={inputCls} value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className={labelCls}>Email</label>
            <input type="email" className={inputCls} value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        </form>
      </Modal>

      <Modal open={modal?.kind === "roles"} title={`Roles · ${modal?.user?.email || modal?.user?.username || ""}`} onClose={close} size="md" footer={saveBtn("Save roles", submitRoles)}>
        <Checklist items={roleItems} value={form.roleIds || []} onChange={(v) => setForm({ ...form, roleIds: v })} columns={1} />
      </Modal>

      <Modal open={modal?.kind === "modules"} title={`Modules · ${modal?.user?.email || modal?.user?.username || ""}`} onClose={close} size="lg" footer={saveBtn("Save modules", submitModules)}>
        <div className="max-h-[60vh] overflow-y-auto pr-1">
          <Checklist items={moduleItems} value={form.modules || []} onChange={(v) => setForm({ ...form, modules: v })} />
        </div>
      </Modal>

      <LinkModal link={link} onClose={() => setLink(null)} />
    </div>
  );
}
