import { useContext } from "react";
import { createPortal } from "react-dom";

import { HeaderSlotContext } from "../layout/header-slot";

// The title goes in the top bar; the description and actions stay above the page.
function PageHeader({ title, subtitle, children }) {
  const slot = useContext(HeaderSlotContext);

  return (
    <>
      {slot && createPortal(<h1 className="truncate text-sm font-semibold text-fg">{title}</h1>, slot)}
      {(subtitle || children) && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-muted">{subtitle}</p>
          {children && <div className="flex flex-wrap gap-2">{children}</div>}
        </div>
      )}
    </>
  );
}

export default PageHeader;
