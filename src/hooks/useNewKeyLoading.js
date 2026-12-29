import { useEffect, useState } from "react";
import { useIsFetching } from "@tanstack/react-query";
import { isNewKeyLoad } from "@/lib/newKeyLoading";

const SHOW_AFTER_MS = 250;
const SLOW_AFTER_MS = 15_000;

/** True (after 250 ms) while any query loads a key with no data yet; `slow` after 15 s. */
export default function useNewKeyLoading() {
  const n = useIsFetching({ predicate: isNewKeyLoad });
  const [on, setOn] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!n) {
      setOn(false);
      setSlow(false);
      return undefined;
    }
    const t1 = setTimeout(() => setOn(true), SHOW_AFTER_MS);
    const t2 = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [n > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  return { active: on, slow };
}

