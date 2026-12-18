import { useEffect, useState } from 'react';

/** True once `active` has stayed true for `ms`, e.g. while a sleeping free-tier server wakes up. */
export default function useSlowHint(active, ms = 4000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) { setSlow(false); return undefined; }
    const timer = setTimeout(() => setSlow(true), ms);
    return () => clearTimeout(timer);
  }, [active, ms]);
  return slow;
}

export const WAKING_UP = 'The server is waking up. On free hosting this can take up to a minute after a period of inactivity.';
