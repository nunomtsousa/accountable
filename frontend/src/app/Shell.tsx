import { Outlet } from "react-router";

import { useMeta } from "@/api/meta";
import { Sidebar } from "@/app/Sidebar";
import { useSidebar } from "@/app/useSidebar";
import { cn } from "@/lib/cn";
import { formatDate, formatWeekday } from "@/lib/format";

export function Shell() {
  const { collapsed, toggle } = useSidebar();
  const meta = useMeta();
  const footer = meta.data ? { weekday: formatWeekday(meta.data.today), date: formatDate(meta.data.today) } : null;
  return (
    <div className={cn("grid min-h-screen gap-4 p-4", collapsed ? "grid-cols-[72px_minmax(0,1fr)]" : "grid-cols-[232px_minmax(0,1fr)]")}>
      <Sidebar collapsed={collapsed} onToggle={toggle} footer={footer} />
      <main className="min-w-0 px-2 pt-2 pb-6">
        <Outlet />
      </main>
    </div>
  );
}
