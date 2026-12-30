import { useEffect, useState } from "react";

import { parseRange, type Range } from "@/features/dashboard/dashboardData";

export const RANGE_STORAGE_KEY = "accountable.dashboard.range";

function storedRange(): Range {
  try {
    return parseRange(window.localStorage.getItem(RANGE_STORAGE_KEY));
  } catch {
    return parseRange(null);
  }
}

/** The dashboard's month range (D-1): 3, 6 or 12, starting at 6 and remembered in this browser. */
export function useDashboardRange(): [Range, (range: Range) => void] {
  const [range, setRange] = useState<Range>(storedRange);
  useEffect(() => {
    try {
      window.localStorage.setItem(RANGE_STORAGE_KEY, String(range));
    } catch {
      // Storage can be off in private windows; the choice then lasts until the page closes.
    }
  }, [range]);
  return [range, setRange];
}
