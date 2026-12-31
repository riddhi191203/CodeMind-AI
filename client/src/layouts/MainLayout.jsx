import { useState } from "react";
import { useLocation } from "react-router-dom";

import Navbar from "../components/layout/Navbar";
import Sidebar from "../components/layout/Sidebar";
import VerifyBanner from "../components/VerifyBanner";
import { HeaderSlotContext } from "../components/layout/header-slot";
import { isWidePage } from "../components/layout/nav";

function MainLayout({ children }) {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [headerSlot, setHeaderSlot] = useState(null);

  return (
    <div className="flex min-h-screen bg-canvas text-slate-100">
      <a href="#content" className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60]">
        Skip to content
      </a>
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar onOpenSidebar={() => setMobileOpen(true)} slotRef={setHeaderSlot} />
        <main id="content" tabIndex={-1} className="flex-1 px-4 py-4 outline-none lg:px-6">
          <div className={`mx-auto w-full ${isWidePage(pathname) ? "" : "max-w-[1200px]"}`}>
            <VerifyBanner />
            <HeaderSlotContext.Provider value={headerSlot}>{children}</HeaderSlotContext.Provider>
          </div>
        </main>
      </div>
    </div>
  );
}

export default MainLayout;
