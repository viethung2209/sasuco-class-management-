"use client";

import * as React from "react";

/**
 * Clock for screens whose content depends on "right now".
 *
 * Returns `null` until `ready`, so the server render and the first client
 * render produce the same markup. The reading is then pinned — a screen that
 * re-read the clock on every render would recompute its whole derived state
 * constantly — but refreshed whenever the window regains focus, the same
 * trigger the automatic lifecycle sweep uses. That keeps a tab left open
 * overnight from evaluating yesterday's time window.
 */
export function useNow(ready: boolean): Date | null {
  const [readAt, setReadAt] = React.useState(() => Date.now());

  React.useEffect(() => {
    const onFocus = () => setReadAt(Date.now());
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  return React.useMemo(
    () => (ready ? new Date(readAt) : null),
    [ready, readAt]
  );
}
