import { useEffect, useState } from "react";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";

const SHOW_AFTER_MS = 250;

/**
 * Thin progress bar at the top of the content while ANY request is in flight.
 *
 * It counts requests (useIsFetching / useIsMutating), so it is not a single
 * shared boolean: with five requests running, the first one finishing does
 * not hide it; it goes away when the last one settles. It appears only after
 * 250 ms, so cached or fast responses do not make it flicker. Page, table and
 * button loaders are unchanged; this only says "something is still loading".
 */
export default function GlobalFetchIndicator() {
  const active = useIsFetching() + useIsMutating();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return undefined;
    }
    const t = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    return () => clearTimeout(t);
  }, [active > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className={`global-fetch ${visible ? "global-fetch--on" : ""}`}
      role="progressbar"
      aria-hidden={!visible}
      aria-label="Loading data"
      aria-busy={visible}
    />
  );
}
