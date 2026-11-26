import { useEffect, useMemo, useState } from "react";
import { Loader2, Lock, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import { getErrorMessage } from "@/lib/apiClient";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import Checklist from "../components/Checklist";
import { useCreateRole, useDeleteRole, useRbacPermissions, useRoles, useUpdateRole } from "../rbacApi";

/**
 * Roles admin (backend /api/auth/role/*): pick a role on the left, edit its
 * name, description and permission checklist on the right.
 *
 * Admin always holds every permission (read-only). System roles can be
 * re-permissioned but not renamed or deleted. A role still assigned to users
 * cannot be deleted (409 ROLE_IN_USE). You can only grant permissions you
 * hold yourself; the backend enforces all of this.
 */
const inputCls =
  "w-full px-3 py-2.5 rounded-xl border border-gray-200 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none text-sm bg-white";
const labelCls = "block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5";
const NEW = "new";

export default function RolesPage() {
  const { user: me } = useAuth();
  const canCreate = hasPermission(me, "roles.create");
  const canUpdate = hasPermission(me, "roles.update");
  const canDelete = hasPermission(me, "roles.delete");

  const rolesQ = useRoles();
  const permsQ = useRbacPermissions(hasPermission(me, "permissions.view"));
  const createMut = useCreateRole();
  const updateMut = useUpdateRole();
  const deleteMut = useDeleteRole();

  const roles = useMemo(() => rolesQ.data ?? [], [rolesQ.data]);
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState({ name: "", description: "", permissions: [] });

  const selected = selectedId === NEW ? null : roles.find((r) => r.id === selectedId) || null;
  const isAdmin = selected?.name?.toLowerCase() === "admin";
  const editable = selectedId === NEW ? canCreate : canUpdate && !isAdmin;

  useEffect(() => {
    if (selectedId === null && roles.length) setSelectedId(roles[0].id);
  }, [roles, selectedId]);

  useEffect(() => {
    if (selectedId === NEW) setDraft({ name: "", description: "", permissions: [] });
    else if (selected) {
      setDraft({ name: selected.name, description: selected.description || "",
        permissions: selected.permissions.map((p) => p.slug) });
    }
  }, [selectedId, selected]);

  // Catalogue from /permission (needs permissions.view); otherwise the union of
  // what the roles already carry, which is enough to edit a checklist.
  const permItems = useMemo(() => {
    const source = permsQ.data
      ?? Object.values(Object.fromEntries(roles.flatMap((r) => r.permissions).map((p) => [p.slug, p])));
    const mine = me?.permissions;
    return source.map((p) => ({
      value: p.slug,
      label: p.name,
      hint: p.slug,
      group: p.category,
      // Granting what you do not hold is refused server-side; show it disabled.
      disabled: !(mine instanceof Set ? mine.has(p.slug) : false) && !draft.permissions.includes(p.slug),
    }));
  }, [permsQ.data, roles, me?.permissions, draft.permissions]);

  const save = async () => {
    try {
      if (selectedId === NEW) {
        const out = await createMut.mutateAsync({ name: draft.name.trim(), description: draft.description,
          permissionIds: draft.permissions });
        toast.success(`Role ${out.role.name} created`);
        setSelectedId(out.role.id);
      } else {
        const body = { id: selected.id, description: draft.description, permissionIds: draft.permissions };
        if (!selected.is_system) body.name = draft.name.trim();
        await updateMut.mutateAsync(body);
        toast.success("Role saved");
      }
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  const remove = async () => {
    if (!selected || !window.confirm(`Delete role ${selected.name}?`)) return;
    try {
      await deleteMut.mutateAsync(selected.id);
      toast.success("Role deleted");
      setSelectedId(null);
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  if (rolesQ.isLoading) return <LoadingSpinner />;
  if (rolesQ.isError) return <ErrorState error={rolesQ.error} onRetry={rolesQ.refetch} />;

  const pending = createMut.isPending || updateMut.isPending;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Roles</h1>
          <p className="text-sm text-gray-500">A role is a named set of permissions. Users can hold several roles.</p>
        </div>
        {canCreate && (
          <button onClick={() => setSelectedId(NEW)}
            className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-accent-700 text-white font-medium hover:bg-accent-800">
            <Plus className="w-4 h-4" /> New role
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-2 h-fit">
          {roles.map((r) => (
            <button key={r.id} type="button" onClick={() => setSelectedId(r.id)}
              className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 ${
                r.id === selectedId ? "bg-primary-50 text-primary-800" : "hover:bg-gray-50 text-gray-700"}`}>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-medium text-sm truncate">
                  {r.name}{r.is_system && <Lock className="w-3 h-3 text-gray-300" aria-label="system role" />}
                </span>
                <span className="block text-[11px] text-gray-400">{r.permissions.length} permissions · {r.user_count} users</span>
              </span>
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          {selectedId === null ? (
            <p className="text-sm text-gray-400">Pick a role.</p>
          ) : (
            <>
              {isAdmin && (
                <p className="text-xs bg-amber-50 text-amber-700 border border-amber-100 rounded-lg px-3 py-2">
                  Admin always holds every permission, including ones added later. It cannot be edited.
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className={labelCls}>Name</label>
                  <input className={inputCls} value={draft.name} disabled={!editable || selected?.is_system}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Collections team" /></div>
                <div><label className={labelCls}>Description</label>
                  <input className={inputCls} value={draft.description} disabled={!editable}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></div>
              </div>
              <div>
                <label className={labelCls}>Permissions ({draft.permissions.length})</label>
                <div className="max-h-[55vh] overflow-y-auto pr-1">
                  <Checklist items={permItems} value={draft.permissions} disabled={!editable}
                    onChange={(v) => setDraft({ ...draft, permissions: v })} />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                <div>
                  {canDelete && selected && !selected.is_system && (
                    <button type="button" onClick={remove} disabled={selected.user_count > 0 || deleteMut.isPending}
                      title={selected.user_count > 0 ? "Unassign this role from every user first" : "Delete role"}
                      className="inline-flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed">
                      <Trash2 className="w-4 h-4" /> Delete
                    </button>
                  )}
                </div>
                {editable && (
                  <button type="button" onClick={save} disabled={pending || !draft.name.trim()}
                    className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-accent-700 text-white font-medium hover:bg-accent-800 disabled:opacity-50">
                    {pending && <Loader2 className="w-4 h-4 animate-spin" />}
                    {selectedId === NEW ? "Create role" : "Save role"}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
