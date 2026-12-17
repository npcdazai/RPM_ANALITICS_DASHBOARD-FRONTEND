import { Link, useLocation } from "react-router-dom";
import { Compass, ArrowLeft } from "lucide-react";

/* Rendered for any URL that matches no route.
 *
 * Without this the app showed a completely blank page: <Routes> matched
 * nothing, so neither the sidebar nor any chrome rendered and there was no
 * way back except editing the address bar. A wrong URL should still leave
 * you inside the dashboard. */
export default function RpmNotFoundPage() {
  const { pathname } = useLocation();
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-14 h-14 rounded-2xl bg-primary-50 flex items-center justify-center mb-5">
        <Compass className="w-7 h-7 text-primary-600" />
      </div>
      <h1 className="text-xl font-semibold text-gray-900">This page doesn&apos;t exist</h1>
      <p className="mt-2 text-sm text-gray-500 max-w-md">
        Nothing is served at <code className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-700">{pathname}</code>.
        It may have been renamed or removed. Everything available is in the sidebar.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-800 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Overview
      </Link>
    </div>
  );
}
