import { Link, useLocation } from "react-router-dom";
import { X } from "lucide-react";

import Brand from "../ui/Brand";
import { navGroups } from "./nav";

function SidebarContent({ collapsed, onCloseMobile }) {
  const { pathname } = useLocation();

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <Link to="/dashboard" onClick={onCloseMobile}>
          <Brand compact={collapsed} />
        </Link>
        <button type="button" onClick={onCloseMobile} aria-label="Close menu" className="btn btn-secondary px-2 lg:hidden">
          <X size={18} />
        </button>
      </div>

      <div className="space-y-6">
        {navGroups.map(([title, items]) => (
          <div key={title}>
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</p>
            )}
            <nav aria-label={title} className="space-y-0.5">
              {items.map(([name, Icon, path]) => {
                const active = pathname === path;
                return (
                  <Link
                    key={path}
                    to={path}
                    onClick={onCloseMobile}
                    title={collapsed ? name : undefined}
                    aria-label={name}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active ? "bg-violet-500/15 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"
                    } ${collapsed ? "justify-center" : ""}`}
                  >
                    <Icon size={17} className={active ? "text-violet-300" : ""} />
                    {!collapsed && name}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
      </div>
    </>
  );
}

function Sidebar({ collapsed, mobileOpen, onCloseMobile }) {
  return (
    <>
      <aside className={`sticky top-0 hidden h-screen shrink-0 overflow-y-auto border-r border-white/10 bg-[#070918] px-3 py-4 lg:block ${collapsed ? "w-[72px]" : "w-60"}`}>
        <SidebarContent collapsed={collapsed} onCloseMobile={onCloseMobile} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close sidebar" className="absolute inset-0 bg-black/70" onClick={onCloseMobile} />
          <aside className="relative h-full w-64 overflow-y-auto border-r border-white/10 bg-[#070918] px-3 py-4">
            <SidebarContent collapsed={false} onCloseMobile={onCloseMobile} />
          </aside>
        </div>
      )}
    </>
  );
}

export default Sidebar;
