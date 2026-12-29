import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Check, Layers, Pencil, Plus, Search, Sparkles, Trash2, X } from "lucide-react";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { toApiError } from "@/lib/apiError";
import {
  createRpmChannelGroup, deleteRpmChannelGroup, suggestRpmChannelGroups, updateRpmChannelGroup,
  useRpmChannelGroups, useRpmRawChannels,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import { applyGroupRename, groupIndex, matchesChannel } from "@/features/rpm/lib/channelGroups";

const fmtN = (n) => (n === null || n === undefined ? "–" : Number(n).toLocaleString("en-IN"));

/**
 * Acquire → Channels → Channel groups (24-Dec-2026, contract G).
 *
 * The same partner arrives under several utm_source spellings (ValueLeaf,
 * valueleaf, value_leaf ...). A group gathers them so the Channel filter on
 * every page can select the whole partner at once ("group:<slug>").
 * Left: every raw channel seen in the dates, with counts, spellings and its
 * current group. Right: the groups. A raw channel belongs to at most one
 * group; adding it to another moves it (the server says so).
 * Writing needs dash.rules.edit (same as Commercial rules).
 */
export default function RpmChannelGroupsPage() {
  const { user } = useAuth();
  const canEdit = hasPermission(user, "dash.rules.edit");
  const qc = useQueryClient();
  const rpmF = useRpmFilter("Last 30 days");
  const { filter, channels, setChannels } = rpmF;
  const rawQ = useRpmRawChannels(filter);
  const groupsQ = useRpmChannelGroups();

  const [q, setQ] = useState("");
  const [onlyFree, setOnlyFree] = useState(false);
  const [sel, setSel] = useState([]);
  const [target, setTarget] = useState("");
  const [newName, setNewName] = useState("");
  const [newNote, setNewNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null); // {id, name, note}
  const [suggestions, setSuggestions] = useState(null);

  const raw = useMemo(() => (Array.isArray(rawQ.data) ? rawQ.data : []), [rawQ.data]);
  const groups = useMemo(() => (Array.isArray(groupsQ.data) ? groupsQ.data : []), [groupsQ.data]);
  const byKey = useMemo(() => groupIndex(groups), [groups]);
  const shown = raw.filter((r) => (!onlyFree || !(r.group_id ?? byKey[r.key]?.id)) && matchesChannel(r, q));
  const notReady = (qq) => qq.isError && [404, 405, 501].includes(qq.error?.response?.status);

  const done = async (res, msg) => {
    const moved = res?.moved || [];
    toast.success(msg);
    if (moved.length) {
      toast(`Moved from another group: ${moved.map((m) => `${m.key} (from ${m.from_group || m.from_group_id})`).join(", ")}`,
        { icon: "ℹ️", duration: 6000 });
    }
    // Groups change what every page's channel filter selects: refetch everything.
    await qc.invalidateQueries();
  };

  const run = async (fn, msg) => {
    if (busy) return null;
    setBusy(true);
    try {
      const res = await fn();
      await done(res, msg);
      return res;
    } catch (e) {
      const err = toApiError(e, "Could not save the channel group.");
      toast.error(err.kind === "forbidden" ? "You need the commercial-rules edit permission to change groups." : err.message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const toggle = (key) => setSel((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));
  const allShownSelected = shown.length > 0 && shown.every((r) => sel.includes(r.key));
  const toggleAll = () => setSel(allShownSelected ? sel.filter((k) => !shown.some((r) => r.key === k))
    : [...new Set([...sel, ...shown.map((r) => r.key)])]);

  const createFromSelection = async () => {
    if (!newName.trim()) return toast.error("Give the group a name.");
    const res = await run(() => createRpmChannelGroup({ name: newName.trim(), note: newNote.trim() || undefined, members: sel }),
      `Group "${newName.trim()}" created`);
    if (res) { setNewName(""); setNewNote(""); setSel([]); }
    return res;
  };

  const addToGroup = async () => {
    const g = groups.find((x) => String(x.id) === String(target));
    if (!g) return toast.error("Pick a group.");
    const members = [...new Set([...(g.members || []).map((m) => m.key), ...sel])];
    const res = await run(() => updateRpmChannelGroup(g.id, { members }), `Added ${sel.length} to "${g.name}"`);
    if (res) setSel([]);
    return res;
  };

  const removeMember = (g, key) =>
    run(() => updateRpmChannelGroup(g.id, { members: (g.members || []).map((m) => m.key).filter((k) => k !== key) }),
      `Removed ${key} from "${g.name}"`);

  const saveEdit = async () => {
    const g = groups.find((x) => x.id === editing.id);
    const res = await run(() => updateRpmChannelGroup(editing.id, { name: editing.name.trim(), note: editing.note }),
      `Group "${editing.name.trim()}" saved`);
    if (res) {
      // A rename changes the slug: keep the page filter pointing at the group.
      if (g && res.slug && res.slug !== g.slug) setChannels(applyGroupRename(channels, g.slug, res.slug));
      setEditing(null);
    }
  };

  const remove = async (g) => {
    if (!window.confirm(`Delete group "${g.name}"? Its channels stay; they just are not grouped any more.`)) return;
    const res = await run(() => deleteRpmChannelGroup(g.id), `Group "${g.name}" deleted`);
    if (res !== null) setChannels(channels.filter((c) => c !== `group:${g.slug}`));
  };

  const suggest = async () => {
    setBusy(true);
    try {
      setSuggestions(await suggestRpmChannelGroups(filter));
    } catch (e) {
      const err = toApiError(e);
      toast.error(err.status === 404 ? "Suggestions are not available yet." : err.message);
    } finally {
      setBusy(false);
    }
  };

  if (notReady(groupsQ) && notReady(rawQ)) {
    return (
      <div className="space-y-4">
        <h1 className="page-title">Channel groups</h1>
        <div className="card p-6 text-sm text-gray-500">
          Not available yet: the server does not provide channel groups. They appear here once the backend change
          (migration 023, /api/rpm/channel-groups) is deployed.
        </div>
      </div>
    );
  }

  const btn = "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-40";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Channel groups</h1>
          <p className="text-sm text-gray-500 mt-1">
            Gather the spellings of one channel into a group; the Channel filter on every page can then pick the
            whole group. Counts are for the dates below.
          </p>
        </div>
        {canEdit && (
          <button type="button" onClick={suggest} disabled={busy}
            className={`${btn} border border-primary-200 bg-white text-primary-700 hover:bg-primary-50`}>
            <Sparkles className="w-3.5 h-3.5" />Suggest groups
          </button>
        )}
      </div>

      <RpmFilterBar f={rpmF} endpoints={["/rpm/channels/raw"]} />

      {!canEdit && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          Read only: changing groups needs the commercial-rules edit permission.
        </p>
      )}

      {suggestions && (
        <div className="card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-700">Suggested groups (not saved)</h2>
            <button type="button" onClick={() => setSuggestions(null)} className="text-gray-400 hover:text-gray-700">
              <X className="w-4 h-4" />
            </button>
          </div>
          {!suggestions.length && <p className="text-sm text-gray-400">No obvious groups found.</p>}
          <ul className="grid gap-2 md:grid-cols-2">
            {suggestions.map((s) => (
              <li key={s.slug || s.name} className="rounded-xl border border-gray-200 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <strong>{s.name}</strong>
                  <button type="button" disabled={busy}
                    onClick={async () => {
                      const res = await run(() => createRpmChannelGroup({ name: s.name, members: s.members }),
                        `Group "${s.name}" created`);
                      if (res) setSuggestions((x) => x.filter((y) => y !== s));
                    }}
                    className={`${btn} bg-primary-600 text-white hover:bg-primary-700`}>
                    <Plus className="w-3.5 h-3.5" />Create
                  </button>
                </div>
                <p className="mt-1 text-xs text-gray-500 break-words">{(s.members || []).join(", ")}</p>
                <p className="text-xs text-gray-400">{fmtN(s.signups)} sign-ups · {fmtN(s.loans)} loans</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-5">
        {/* ── Left: raw channels ── */}
        <div className="card xl:col-span-3 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-gray-700 mr-auto">All channels ({raw.length})</h2>
            <div className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-2 py-1">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search channel or spelling"
                aria-label="Search channels" className="text-sm focus:outline-none w-48" />
            </div>
            <label className="flex items-center gap-1.5 text-xs text-gray-600">
              <input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} />
              Not in a group
            </label>
          </div>

          {canEdit && sel.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-primary-100 bg-primary-50/60 px-4 py-2.5 text-xs">
              <strong className="text-primary-800">{sel.length} selected</strong>
              <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Add to group"
                className="rounded-lg border border-gray-200 bg-white px-2 py-1">
                <option value="">Add to group…</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <button type="button" disabled={busy || !target} onClick={addToGroup}
                className={`${btn} bg-primary-600 text-white hover:bg-primary-700`}>Add</button>
              <span className="text-gray-400">or</span>
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New group name"
                aria-label="New group name" className="rounded-lg border border-gray-200 px-2 py-1" />
              <input value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="Note (optional)"
                aria-label="New group note" className="rounded-lg border border-gray-200 px-2 py-1" />
              <button type="button" disabled={busy || !newName.trim()} onClick={createFromSelection}
                className={`${btn} bg-white border border-primary-300 text-primary-700 hover:bg-primary-50`}>
                <Plus className="w-3.5 h-3.5" />Create group
              </button>
              <button type="button" onClick={() => setSel([])} className="ml-auto text-gray-500 hover:underline">Clear</button>
            </div>
          )}

          {rawQ.isPending ? (
            <p className="px-4 py-6 text-sm text-gray-400">Loading channels…</p>
          ) : notReady(rawQ) ? (
            <p className="px-4 py-6 text-sm text-gray-500">Not available yet: /api/rpm/channels/raw.</p>
          ) : (
            <div className="overflow-auto" style={{ maxHeight: "34rem" }}>
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white">
                  <tr className="text-left text-gray-500 border-b border-gray-200">
                    {canEdit && (
                      <th className="px-3 py-2 w-8">
                        <input type="checkbox" aria-label="Select all shown" checked={allShownSelected} onChange={toggleAll} />
                      </th>
                    )}
                    <th className="px-3 py-2 font-medium">Channel</th>
                    <th className="px-3 py-2 font-medium">Spellings seen</th>
                    <th className="px-3 py-2 font-medium text-right">Sign-ups</th>
                    <th className="px-3 py-2 font-medium text-right">Loans</th>
                    <th className="px-3 py-2 font-medium">Group</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const gName = r.group || byKey[r.key]?.name || "";
                    return (
                      <tr key={r.key} className={`border-b border-gray-100 ${sel.includes(r.key) ? "bg-primary-50/50" : ""}`}>
                        {canEdit && (
                          <td className="px-3 py-1.5">
                            <input type="checkbox" aria-label={`Select ${r.key}`} checked={sel.includes(r.key)}
                              onChange={() => toggle(r.key)} />
                          </td>
                        )}
                        <td className="px-3 py-1.5">
                          <div className="font-medium text-gray-800">{r.label || r.key}</div>
                          {r.label && r.label !== r.key && <div className="text-xs text-gray-400">{r.key}</div>}
                        </td>
                        <td className="px-3 py-1.5 text-xs text-gray-500 max-w-[16rem] truncate"
                          title={(r.variants || []).join(", ")}>
                          {(r.variants || []).slice(0, 4).join(", ")}
                          {(r.variants || []).length > 4 ? ` +${r.variants.length - 4}` : ""}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{fmtN(r.signups)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{fmtN(r.loans)}</td>
                        <td className="px-3 py-1.5">
                          {gName ? (
                            <span className="rounded-full bg-primary-100 px-2 py-0.5 text-xs font-semibold text-primary-800">{gName}</span>
                          ) : <span className="text-xs text-gray-300">–</span>}
                        </td>
                      </tr>
                    );
                  })}
                  {!shown.length && (
                    <tr><td colSpan={6} className="px-3 py-6 text-sm text-gray-400">No channel matches.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── Right: groups ── */}
        <div className="xl:col-span-2 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary-600" />
            <h2 className="text-xs font-bold uppercase tracking-widest text-primary-700">Groups ({groups.length})</h2>
          </div>
          {groupsQ.isPending && <p className="text-sm text-gray-400">Loading groups…</p>}
          {notReady(groupsQ) && <p className="text-sm text-gray-500">Not available yet: /api/rpm/channel-groups.</p>}
          {!groupsQ.isPending && !groups.length && !notReady(groupsQ) && (
            <p className="card p-4 text-sm text-gray-400">
              No groups yet. Tick channels on the left, name the group and click Create group.
            </p>
          )}
          {groups.map((g) => (
            <div key={g.id} className="card p-4 space-y-2">
              {editing?.id === g.id ? (
                <div className="space-y-2">
                  <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    aria-label="Group name" className="w-full rounded-lg border border-gray-200 px-2 py-1 text-sm font-semibold" />
                  <input value={editing.note || ""} onChange={(e) => setEditing({ ...editing, note: e.target.value })}
                    placeholder="Note" aria-label="Group note" className="w-full rounded-lg border border-gray-200 px-2 py-1 text-xs" />
                  <div className="flex gap-2">
                    <button type="button" disabled={busy || !editing.name.trim()} onClick={saveEdit}
                      className={`${btn} bg-primary-600 text-white`}><Check className="w-3.5 h-3.5" />Save</button>
                    <button type="button" onClick={() => setEditing(null)} className={`${btn} text-gray-600`}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-gray-800">{g.name}</h3>
                    <p className="text-[11px] text-gray-400">group:{g.slug}{g.note ? ` · ${g.note}` : ""}</p>
                  </div>
                  {canEdit && (
                    <div className="flex gap-1">
                      <button type="button" title="Rename" aria-label={`Rename ${g.name}`}
                        onClick={() => setEditing({ id: g.id, name: g.name, note: g.note || "" })}
                        className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Pencil className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Delete" aria-label={`Delete ${g.name}`} onClick={() => remove(g)}
                        className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  )}
                </div>
              )}
              <ul className="flex flex-wrap gap-1.5">
                {(g.members || []).map((m) => (
                  <li key={m.key} className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                    {m.label || m.key}
                    {canEdit && (
                      <button type="button" aria-label={`Remove ${m.key}`} onClick={() => removeMember(g, m.key)}
                        disabled={busy} className="text-gray-400 hover:text-red-600"><X className="w-3 h-3" /></button>
                    )}
                  </li>
                ))}
                {!(g.members || []).length && <li className="text-xs text-gray-400">No channels.</li>}
              </ul>
              <button type="button" onClick={() => setChannels([`group:${g.slug}`])}
                className="text-xs font-semibold text-primary-600 hover:underline">
                Filter pages by this group
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
