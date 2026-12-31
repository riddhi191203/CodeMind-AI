import { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ExternalLink, LogOut, Menu, Settings } from "lucide-react";

import { AuthContext } from "../../context/auth-context";
import { pageCrumb } from "./nav";

const itemClass = "flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-300 hover:bg-white/5 hover:text-white";

function UserMenu() {
  const { user, logout } = useContext(AuthContext);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (event) => {
      if (event.key === "Escape" || (event.type === "pointerdown" && !ref.current.contains(event.target))) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  const initials = user?.name?.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "U";

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label="Account menu" className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">
        {initials}
      </button>

      {open && (
        <div className="panel absolute right-0 mt-2 w-60 overflow-hidden shadow-2xl shadow-black/50">
          <div className="border-b border-white/10 px-4 py-3">
            <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
          </div>
          <Link to="/profile" className={itemClass}><Settings size={15} />Settings</Link>
          <a href="https://github.com/riddhi191203/CodeMind-AI" target="_blank" rel="noreferrer" className={itemClass}>
            <ExternalLink size={15} />Source code
          </a>
          <button type="button" onClick={logout} className={`${itemClass} cursor-pointer border-t border-white/10`}>
            <LogOut size={15} />Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Navbar({ onOpenSidebar, slotRef }) {
  const { pathname } = useLocation();
  const { group, name } = pageCrumb(pathname);

  return (
    <header className="sticky top-0 z-40 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" onClick={onOpenSidebar} aria-label="Open menu" className="btn btn-secondary px-2 lg:hidden">
          <Menu size={18} />
        </button>
        {group && <span className="hidden shrink-0 text-sm text-subtle sm:inline">{group} /</span>}
        {/* A page heading lands in the slot; without one the menu name shows. */}
        <div ref={slotRef} className="peer min-w-0 empty:hidden" />
        <p className="truncate text-sm font-semibold text-fg peer-[:not(:empty)]:hidden">{name}</p>
      </div>
      <UserMenu />
    </header>
  );
}

export default Navbar;
