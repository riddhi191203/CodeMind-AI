import { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LogOut, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";

import { AuthContext } from "../../context/auth-context";
import Logo from "../ui/Logo";
import { isActive, navGroups, settingsItem } from "./nav";

const STORAGE_KEY = "codemind-sidebar";

function NavItem({ item: [name, Icon, path], collapsed, onNavigate }) {
  const { pathname } = useLocation();
  const active = isActive(pathname, path);

  return (
    <Link
      to={path}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? name : undefined}
      className={`flex h-8 items-center gap-2.5 rounded-md text-[13px] font-medium pointer-coarse:h-10 ${
        collapsed ? "justify-center" : "px-2.5"
      } ${active ? "bg-accent-fill/15 text-fg" : "text-muted hover:bg-hover hover:text-fg"}`}
    >
      <Icon size={16} className={`shrink-0 ${active ? "text-accent" : ""}`} />
      <span className={collapsed ? "sr-only" : "truncate"}>{name}</span>
    </Link>
  );
}

function SidebarContent({ collapsed = false, onNavigate, action }) {
  const { logout } = useContext(AuthContext);

  return (
    <>
      <div className={`flex h-12 shrink-0 items-center justify-between border-b border-line ${collapsed ? "justify-center" : "px-3"}`}>
        <Link to="/dashboard" onClick={onNavigate} aria-label="CodeMind AI dashboard" className="flex min-w-0 items-center gap-2">
          <Logo size={28} />
          {!collapsed && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[15px] font-bold tracking-tight text-fg">
                CodeMind<span className="text-accent">.AI</span>
              </span>
            </span>
          )}
        </Link>
        {action}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {navGroups.map(([title, items], index) => (
          <nav key={title} aria-label={title} className={`space-y-0.5 ${index ? (collapsed ? "mt-2 border-t border-line pt-2" : "mt-4") : ""}`}>
            {!collapsed && <p className="px-2.5 pb-1 text-xs font-medium text-subtle">{title}</p>}
            {items.map((item) => (
              <NavItem key={item[2]} item={item} collapsed={collapsed} onNavigate={onNavigate} />
            ))}
          </nav>
        ))}
      </div>

      <nav aria-label="Account" className="shrink-0 space-y-0.5 border-t border-line p-2">
        <NavItem item={settingsItem} collapsed={collapsed} onNavigate={onNavigate} />
        <button type="button" onClick={logout} title={collapsed ? "Sign out" : undefined} className={`flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md text-[13px] font-medium text-muted hover:bg-hover hover:text-fg pointer-coarse:h-10 ${collapsed ? "justify-center" : "px-2.5"}`}>
          <LogOut size={16} className="shrink-0" />
          <span className={collapsed ? "sr-only" : ""}>Sign out</span>
        </button>
      </nav>
    </>
  );
}

// The phone menu: a modal dialog that traps focus and closes on Escape.
function Drawer({ onClose }) {
  const panel = useRef(null);
  const close = useRef(onClose);

  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const focusable = () => [...panel.current.querySelectorAll("a[href], button:not([disabled])")];

    const onKeyDown = (event) => {
      if (event.key === "Escape") return close.current();
      if (event.key !== "Tab") return;

      const items = focusable();
      const edge = event.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement === edge || !panel.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? items.at(-1) : items[0]).focus();
      }
    };
    const onResize = () => desktop.matches && close.current();

    focusable()[1]?.focus();
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onResize);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onResize);
      opener?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button type="button" tabIndex={-1} aria-label="Close sidebar" className="absolute inset-0 bg-black/70" onClick={onClose} />
      <aside ref={panel} role="dialog" aria-modal="true" aria-label="Navigation" className="relative flex h-full w-64 flex-col border-r border-line bg-sidebar">
        <SidebarContent
          onNavigate={onClose}
          action={
            <button type="button" onClick={onClose} aria-label="Close menu" className="btn btn-secondary px-2">
              <X size={16} />
            </button>
          }
        />
      </aside>
    </div>
  );
}

function Sidebar({ mobileOpen, onCloseMobile }) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === "collapsed");

  const toggle = () => {
    localStorage.setItem(STORAGE_KEY, collapsed ? "open" : "collapsed");
    setCollapsed(!collapsed);
  };

  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <>
      <aside className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line lg:flex ${collapsed ? "w-14" : "w-56"}`}>
        <SidebarContent collapsed={collapsed} />
        <div className="shrink-0 border-t border-line p-2">
          <button type="button" onClick={toggle} aria-label={label} title={label} className={`flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md text-[13px] text-subtle hover:bg-raised hover:text-fg ${collapsed ? "justify-center" : "px-2.5"}`}>
            <Icon size={16} />
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      {mobileOpen && <Drawer onClose={onCloseMobile} />}
    </>
  );
}

export default Sidebar;
