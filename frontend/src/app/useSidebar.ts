import { useCallback, useState, useSyncExternalStore } from "react";

const STORAGE_KEY = "accountable.sidebar";
const WIDE = "(min-width: 1600px)";

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readStored(): "expanded" | "collapsed" | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "expanded" || value === "collapsed" ? value : null;
  } catch {
    return null;
  }
}

/** The sidebar is a full panel on a wide screen and an icon rail below 1600 px. The toggle overrides that, and is remembered. */
export function useSidebar() {
  const wide = useSyncExternalStore(
    subscribeToWidth,
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
  const [stored, setStored] = useState(readStored);
  const collapsed = stored ? stored === "collapsed" : !wide;

  const toggle = useCallback(() => {
    const next = collapsed ? "expanded" : "collapsed";
    setStored(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private mode: the choice just isn't remembered.
    }
  }, [collapsed]);

  return { collapsed, toggle };
}
