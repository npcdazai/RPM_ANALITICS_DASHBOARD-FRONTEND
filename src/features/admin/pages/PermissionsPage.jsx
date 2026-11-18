import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Pencil, Plus, Save, ShieldCheck, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/components/Modal";
import {
  useCreateGroup,
  useDeleteGroup,
  useGroups,
  useMatrix,
  usePermissions,
  useSetGroupPermissions,
  useUpdateGroup,
} from "../api";
import { useAuth } from "@/features/auth/AuthContext";

/**
 * Permission matrix editor (Track 3 §15.5).
 *
 * Rows = groups. Columns = permission keys, grouped by category. Click a cell
 * to toggle; the row stays "dirty" until Save is pressed, which PUTs the full
 * key list for that group (the backend takes replace semantics, so missing
 * keys are revoked).
 *
 * Gated by `<RequireRole min="superadmin">` at the route level; the backend
 * also gates every call with `require_role(SUPERADMIN)` so a forced URL
 * visit by a non-superadmin returns 403.
 */
export default function PermissionsPage() {
  const groupsQ = useGroups();
  const permissionsQ = usePermissions();
  const matrixQ = useMatrix();
  const saveMut = useSetGroupPermissions();
  const createGroupMut = useCreateGroup();
  const updateGroupMut = useUpdateGroup();
  const deleteGroupMut = useDeleteGroup();
  const { user } = useAuth();

  // Local edit state: { [groupId]: Set<permissionKey> }
  const [draft, setDraft] = useState({});
  const [selectedGroup, setSelectedGroup] = useState(null);

  // Modal state — one of: null | {kind: "add"} | {kind: "rename", group} | {kind: "delete", group}
  const [modal, setModal] = useState(null);
  const [modalName, setModalName] = useState("");

  // Build the initial draft once data lands.
  useEffect(() => {
    if (!groupsQ.data || !matrixQ.data) return;
    const next = {};
    for (const g of groupsQ.data) next[g.id] = new Set();
    for (const cell of matrixQ.data) {
      if (!next[cell.group_id]) next[cell.group_id] = new Set();
      next[cell.group_id].add(cell.permission_key);
    }
    setDraft(next);
    if (!selectedGroup && groupsQ.data.length > 0) {
      setSelectedGroup(groupsQ.data[0].id);
    }
  }, [groupsQ.data, matrixQ.data]);

  // Group permissions by category for the column headers.
  const columnsByCategory = useMemo(() => {
    if (!permissionsQ.data) return [];
    const map = new Map();
    for (const p of permissionsQ.data) {
      if (!map.has(p.category)) map.set(p.category, []);
      map.get(p.category).push(p);
    }
    return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
  }, [permissionsQ.data]);

  // Has the selected group been edited since the last save?
  const isDirty = useMemo(() => {
    if (!selectedGroup || !matrixQ.data) return false;
    const current = new Set(
      matrixQ.data
        .filter((c) => c.group_id === selectedGroup)
        .map((c) => c.permission_key),
    );
    const d = draft[selectedGroup] ?? new Set();
    if (current.size !== d.size) return true;
    for (const k of d) if (!current.has(k)) return true;
    return false;
  }, [selectedGroup, matrixQ.data, draft]);

  if (groupsQ.isLoading || permissionsQ.isLoading || matrixQ.isLoading) {
    return (
      <div className="flex items-center gap-3 p-8 text-gray-500">
        <Loader2 className="w-5 h-5 animate-spin" />
        Loading permissions…
      </div>
    );
  }

  const error = groupsQ.error || permissionsQ.error || matrixQ.error;
  if (error) {
    return (
      <div className="m-6 p-4 bg-red-50 text-red-700 rounded-xl border border-red-100">
        {error?.response?.status === 403
          ? "You need the superadmin role to view this page."
          : "Could not load permissions. Please try again."}
      </div>
    );
  }

  const groups = groupsQ.data ?? [];
  const permissions = permissionsQ.data ?? [];

  function toggle(groupId, key) {
    setDraft((prev) => {
      const next = { ...prev };
      const s = new Set(next[groupId] ?? []);
      if (s.has(key)) s.delete(key);
      else s.add(key);
      next[groupId] = s;
      return next;
    });
  }

  async function save(groupId) {
    const keys = Array.from(draft[groupId] ?? []).sort();
    try {
      await saveMut.mutateAsync({ groupId, keys });
      toast.success(`Saved ${keys.length} permission${keys.length === 1 ? "" : "s"}`);
    } catch (e) {
      const msg = e?.response?.data?.detail || "Save failed. Try again.";
      toast.error(msg);
    }
  }

  function revert(groupId) {
    if (!matrixQ.data) return;
    setDraft((prev) => {
      const next = { ...prev };
      next[groupId] = new Set(
        matrixQ.data
          .filter((c) => c.group_id === groupId)
          .map((c) => c.permission_key),
      );
      return next;
    });
  }

  const sel = groups.find((g) => g.id === selectedGroup);
  const selDraft = (selectedGroup && draft[selectedGroup]) || new Set();

  function openAdd() {
    setModalName("");
    setModal({ kind: "add" });
  }

  function openRename(g) {
    setModalName(g.name);
    setModal({ kind: "rename", group: g });
  }

  function openDelete(g) {
    if (g.is_system) {
      toast.error("System groups can't be deleted.");
      return;
    }
    if (g.user_count > 0) {
      toast.error(
        `Reassign the ${g.user_count} user${g.user_count === 1 ? "" : "s"} in this group first.`,
      );
      return;
    }
    setModal({ kind: "delete", group: g });
  }

  function closeModal() {
    setModal(null);
    setModalName("");
  }

  async function submitAdd(e) {
    e?.preventDefault?.();
    const name = modalName.trim();
    if (!name) return;
    try {
      const created = await createGroupMut.mutateAsync({ name });
      toast.success(`Added ${name}`);
      if (created?.id) setSelectedGroup(created.id);
      closeModal();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Create failed.");
    }
  }

  async function submitRename(e) {
    e?.preventDefault?.();
    const name = modalName.trim();
    if (!name || name === modal.group.name) {
      closeModal();
      return;
    }
    try {
      await updateGroupMut.mutateAsync({ groupId: modal.group.id, name });
      toast.success("Group renamed");
      closeModal();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Rename failed.");
    }
  }

  async function submitDelete() {
    try {
      await deleteGroupMut.mutateAsync({ groupId: modal.group.id });
      toast.success("Group deleted");
      if (selectedGroup === modal.group.id) setSelectedGroup(null);
      closeModal();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Delete failed.");
    }
  }

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
          <ShieldCheck className="w-5 h-5 text-primary-700" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Permissions</h1>
          <p className="text-sm text-gray-500">
            Decide which dashboard pages each group can open. Signed in as{" "}
            <span className="font-medium">{user?.username}</span> ({user?.role}).
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        {/* Groups list */}
        <aside className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Groups ({groups.length})
            </span>
            <button
              type="button"
              onClick={openAdd}
              disabled={createGroupMut.isPending}
              className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-accent-700 text-white hover:bg-accent-800 disabled:opacity-50"
              title="Add group"
            >
              <Plus className="w-3 h-3" />
              Add
            </button>
          </div>
          <ul>
            {groups.map((g) => {
              const active = g.id === selectedGroup;
              const count = (draft[g.id] ?? new Set()).size;
              return (
                <li key={g.id} className="group/row relative">
                  <button
                    type="button"
                    onClick={() => setSelectedGroup(g.id)}
                    className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors ${
                      active
                        ? "bg-accent-50 border-l-4 border-accent-600"
                        : "hover:bg-gray-50 border-l-4 border-transparent"
                    }`}
                  >
                    <span
                      className={`shrink-0 w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold ${
                        active ? "bg-accent-600 text-white" : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {g.id}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-sm text-gray-900 truncate pr-14">
                        {g.name}
                      </span>
                      <span className="block text-[11px] text-gray-500 mt-0.5">
                        {count} permission{count === 1 ? "" : "s"}
                        {g.user_count > 0 && ` · ${g.user_count} user${g.user_count === 1 ? "" : "s"}`}
                        {g.is_system && " · system"}
                      </span>
                    </span>
                  </button>
                  {!g.is_system && (
                    <div className="absolute right-2 top-2 flex items-center gap-1 opacity-0 group-hover/row:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => openRename(g)}
                        className="p-1.5 rounded-md bg-white border border-gray-200 text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                        title="Rename"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openDelete(g)}
                        className="p-1.5 rounded-md bg-white border border-gray-200 text-gray-500 hover:text-red-600 hover:bg-red-50"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Matrix row for the selected group */}
        <section className="bg-white rounded-2xl border border-gray-100">
          {sel ? (
            <>
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-semibold text-gray-900">{sel.name}</h2>
                  {sel.description && (
                    <p className="text-xs text-gray-500 mt-0.5">{sel.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {isDirty && (
                    <button
                      type="button"
                      onClick={() => revert(sel.id)}
                      className="text-xs px-3 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
                    >
                      Revert
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!isDirty || saveMut.isPending}
                    onClick={() => save(sel.id)}
                    className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-accent-700 text-white font-medium hover:bg-accent-800 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saveMut.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    Save
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-6">
                {columnsByCategory.map(({ category, items }) => (
                  <div key={category}>
                    <h3 className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-3">
                      {category}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                      {items.map((p) => {
                        const on = selDraft.has(p.key);
                        return (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => toggle(sel.id, p.key)}
                            className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm transition-all ${
                              on
                                ? "bg-accent-50 border-accent-300 text-accent-900"
                                : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                            }`}
                            title={p.key}
                          >
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                                on ? "bg-accent-600 text-white" : "bg-gray-100 text-gray-400"
                              }`}
                            >
                              {on ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                            </span>
                            <span className="truncate">{p.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {permissions.length === 0 && (
                  <div className="text-center py-12 text-gray-400 text-sm">
                    No permissions defined. Run migration 003.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="p-12 text-center text-gray-400 text-sm">
              Select a group on the left to edit its permissions.
            </div>
          )}
        </section>
      </div>

      {/* Add / Rename group modal */}
      <Modal
        open={modal?.kind === "add" || modal?.kind === "rename"}
        title={modal?.kind === "rename" ? `Rename "${modal.group.name}"` : "New group"}
        onClose={closeModal}
        footer={
          <>
            <button
              type="button"
              onClick={closeModal}
              className="text-sm px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={modal?.kind === "rename" ? submitRename : submitAdd}
              disabled={
                !modalName.trim() ||
                createGroupMut.isPending ||
                updateGroupMut.isPending
              }
              className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-accent-700 text-white font-medium hover:bg-accent-800 disabled:opacity-50"
            >
              {(createGroupMut.isPending || updateGroupMut.isPending) && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {modal?.kind === "rename" ? "Rename" : "Create"}
            </button>
          </>
        }
      >
        <form
          onSubmit={modal?.kind === "rename" ? submitRename : submitAdd}
        >
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
            Group name
          </label>
          <input
            autoFocus
            type="text"
            value={modalName}
            onChange={(e) => setModalName(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none text-sm"
            placeholder="e.g. Risk & Compliance"
          />
        </form>
      </Modal>

      {/* Delete group confirm */}
      <Modal
        open={modal?.kind === "delete"}
        title="Delete group?"
        onClose={closeModal}
        footer={
          <>
            <button
              type="button"
              onClick={closeModal}
              className="text-sm px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submitDelete}
              disabled={deleteGroupMut.isPending}
              className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-50"
            >
              {deleteGroupMut.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Delete
            </button>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          Delete group{" "}
          <span className="font-semibold text-gray-900">
            "{modal?.group?.name}"
          </span>
          ? Its permission edges are removed too. This can't be undone.
        </p>
      </Modal>
    </div>
  );
}
