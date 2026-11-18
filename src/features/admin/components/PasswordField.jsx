import { useMemo, useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { usePasswordPolicy } from "../api";

/**
 * Reusable password input with a live, policy-driven checklist underneath.
 * The server is still the only side that decides — this is UX feedback,
 * not a gate.
 *
 * Props:
 *   - value, onChange   controlled
 *   - username          optional, enables "must not contain username" rule
 *   - autoFocus         optional
 *   - label             defaults to "Password"
 */
export default function PasswordField({
  value,
  onChange,
  username,
  autoFocus,
  label = "Password",
}) {
  const [show, setShow] = useState(false);
  const policyQ = usePasswordPolicy();
  const policy = policyQ.data;

  const checks = useMemo(() => {
    if (!policy) return [];
    const u = (username || "").toLowerCase();
    const v = value || "";
    return [
      { ok: v.length >= policy.min_length && v.length <= policy.max_length,
        label: `${policy.min_length}–${policy.max_length} characters` },
      { ok: /[a-z]/.test(v), label: "lowercase letter" },
      { ok: /[A-Z]/.test(v), label: "uppercase letter" },
      { ok: /\d/.test(v), label: "digit" },
      { ok: /[^A-Za-z0-9]/.test(v), label: "symbol" },
      { ok: !u || !v.toLowerCase().includes(u), label: "does not contain the username" },
    ];
  }, [policy, value, username]);

  return (
    <div>
      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
        {label}
      </label>
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus={autoFocus}
          className="w-full px-4 py-2.5 pr-11 rounded-xl border border-gray-200 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none text-sm"
          placeholder={policy ? `At least ${policy.min_length} characters` : "Password"}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {policy && (
        <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
          {checks.map((c) => (
            <li
              key={c.label}
              className={`flex items-center gap-1.5 text-[11px] ${
                c.ok ? "text-emerald-600" : "text-gray-400"
              }`}
            >
              {c.ok ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
              {c.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
