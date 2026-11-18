import { Loader2 } from "lucide-react";

export default function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-32">
      <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
      <span className="ml-3 text-sm text-gray-500 font-medium">Loading...</span>
    </div>
  );
}
