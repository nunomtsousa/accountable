import { Building2, Columns3, Handshake, LayoutDashboard, PanelLeftClose, PanelLeftOpen, Users } from "lucide-react";
import { NavLink } from "react-router";

import { Tooltip } from "@/components/ui/Tooltip";
import { cn } from "@/lib/cn";

const items = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2 },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/deals", label: "Deals", icon: Handshake },
  { to: "/pipeline", label: "Pipeline", icon: Columns3 },
];

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
  /** Today's date from the API, shown at the foot of the full panel. */
  footer?: { weekday: string; date: string } | null;
}

export function Sidebar({ collapsed = false, onToggle, footer }: SidebarProps) {
  return (
    <aside
      className={cn(
        "sticky top-4 flex h-[calc(100vh-32px)] flex-col rounded-panel bg-panel pt-[22px] pb-[18px]",
        collapsed ? "items-center px-2" : "px-3.5",
      )}
    >
      <div className={cn("flex items-center gap-2.5", !collapsed && "px-2")}>
        <span className="grid size-[34px] place-items-center rounded-control bg-green text-[19px] font-bold" aria-hidden="true">
          A
        </span>
        {collapsed ? <span className="sr-only">Accountable</span> : <span className="text-[19px] font-semibold tracking-[-0.015em]">Accountable</span>}
      </div>
      {!collapsed && (
        <p className="max-w-[190px] px-2 pt-3.5 font-serif text-base leading-tight text-muted italic">
          Customers, deals and follow-ups in one place.
        </p>
      )}
      <nav aria-label="Main" className={cn("mt-[30px] grid w-full gap-1", collapsed && "justify-items-center")}>
        {items.map(({ to, label, icon: Icon, end }) => {
          const link = (
            <NavLink
              key={to}
              to={to}
              end={end}
              aria-label={collapsed ? label : undefined}
              className={cn(
                "flex h-11 items-center rounded-control font-medium hover:bg-page aria-[current=page]:bg-green aria-[current=page]:font-semibold",
                collapsed ? "w-11 justify-center" : "gap-3 px-3",
              )}
            >
              <Icon size={20} aria-hidden="true" />
              {!collapsed && label}
            </NavLink>
          );
          return collapsed ? (
            <Tooltip key={to} label={label}>
              {link}
            </Tooltip>
          ) : (
            link
          );
        })}
      </nav>
      <div className="mt-auto grid w-full gap-3">
        {!collapsed && footer && (
          <p className="px-2 text-[13px] text-muted">
            <strong className="block text-sm font-semibold text-midnight">{footer.weekday}</strong>
            {footer.date}
          </p>
        )}
        {onToggle && (
          <Tooltip label={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}>
            <button
              type="button"
              onClick={onToggle}
              aria-label={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}
              aria-expanded={!collapsed}
              className={cn(
                "flex h-10 items-center rounded-control text-muted hover:bg-page hover:text-midnight",
                collapsed ? "w-11 justify-center self-center" : "gap-3 px-3",
              )}
            >
              {collapsed ? <PanelLeftOpen size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}
              {!collapsed && <span className="text-[13px] font-medium">Collapse</span>}
            </button>
          </Tooltip>
        )}
      </div>
    </aside>
  );
}
