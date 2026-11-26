import { useEffect, useState } from "react";

/** Default pause before a typed search hits the API. */
export const SEARCH_DEBOUNCE_MS = 300;

/**
 * `value`, updated only after it has stopped changing for `delay` ms. Put the
 * debounced value in the query key: typing "abcd" then fires one request, not
 * four, and TanStack Query cancels a request whose key was superseded.
 *
 *   const [text, setText] = useState("");
 *   const q = useDebouncedValue(text.trim());
 *   useApiQuery("/x", { params: { q } });
 */
export default function useDebouncedValue(value, delay = SEARCH_DEBOUNCE_MS) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
