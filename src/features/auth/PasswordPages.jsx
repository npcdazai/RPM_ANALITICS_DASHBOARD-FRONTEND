import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import api, { getErrorMessage } from "@/lib/apiClient";

/**
 * Public account pages (no session needed):
 *   /auth/create-password?token=…  first password, from the invite email
 *   /auth/reset-password?token=…   new password, from a reset email
 *   /auth/reset-password           no token: ask for the email (forgot password)
 * Links are one-time JWTs; the server checks type, expiry and that the
 * link has not been used (backend app/auth/flows.py).
 */
const inputCls =
  "w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all text-sm";
const labelCls = "block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2";
const btnCls =
  "w-full inline-flex items-center justify-center gap-2 bg-accent-700 text-white py-3 rounded-xl font-semibold text-sm hover:bg-accent-800 transition-all shadow-lg shadow-accent-600/25 disabled:opacity-60 disabled:cursor-not-allowed";

function Shell({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-700 via-primary-800 to-primary-950 flex items-center justify-center p-4">
      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <img src="/rapidmoney-logo.png" alt="RapidMoney" className="inline-block h-16 w-auto mb-3" />
          <p className="text-primary-300/60 text-sm mt-1">Analytics Dashboard</p>
        </div>
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">{title}</h2>
          {subtitle && <p className="text-sm text-gray-400 mb-6">{subtitle}</p>}
          {children}
          <p className="text-center text-sm mt-6">
            <Link to="/login" className="text-primary-600 hover:underline">Back to sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function Done({ message }) {
  return (
    <div className="text-center space-y-4">
      <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
      <p className="text-sm text-gray-600">{message}</p>
      <Link to="/login" className={btnCls}>Sign in</Link>
    </div>
  );
}

function NewPasswordForm({ endpoint, token, submitLabel }) {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (pw !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await api.post(endpoint, { token, password: pw });
      setDone(res.data.detail || "Password saved.");
    } catch (err) {
      const code = err.response?.data?.code;
      setError(code === "INVALID_OR_EXPIRED_TOKEN"
        ? "This link is invalid, expired or already used. Ask for a new one."
        : getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) return <Done message={done} />;
  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label className={labelCls}>New password</label>
        <div className="relative">
          <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)}
            className={`${inputCls} pr-11`} autoFocus autoComplete="new-password" required />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <p className="text-[11px] text-gray-400 mt-1">10–72 characters; avoid common passwords and your email.</p>
      </div>
      <div>
        <label className={labelCls}>Confirm password</label>
        <input type={show ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)}
          className={inputCls} autoComplete="new-password" required />
      </div>
      {error && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl border border-red-100">{error}</div>}
      <button type="submit" disabled={busy} className={btnCls}>
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}{submitLabel}
      </button>
    </form>
  );
}

function ForgotForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api.post("/auth/forgot-password", { email: email.trim() });
      setDone(res.data.detail);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return <p className="text-sm text-gray-600 bg-primary-50 rounded-xl px-4 py-3">{done}</p>;
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label className={labelCls}>Email</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls}
          placeholder="name@company.com" autoFocus required />
      </div>
      {error && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl border border-red-100">{error}</div>}
      <button type="submit" disabled={busy} className={btnCls}>
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}Send reset link
      </button>
    </form>
  );
}

export function CreatePasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  return (
    <Shell title="Set your password" subtitle="Choose a password to activate your account.">
      {token ? <NewPasswordForm endpoint="/auth/set-password" token={token} submitLabel="Set password" />
        : <p className="text-sm text-red-600">This page needs the link from your invite email.</p>}
    </Shell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  return token ? (
    <Shell title="Choose a new password" subtitle="Your old password stops working once you save.">
      <NewPasswordForm endpoint="/auth/reset-password" token={token} submitLabel="Save new password" />
    </Shell>
  ) : (
    <Shell title="Forgot your password?" subtitle="We'll email you a link to choose a new one.">
      <ForgotForm />
    </Shell>
  );
}
