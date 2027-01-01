import { Link } from "react-router-dom";
import { ArrowLeft, Lock } from "lucide-react";

import { Workspace } from "../components/landing/Previews";
import Brand from "../components/ui/Brand";

function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen bg-canvas text-fg lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <main className="flex min-w-0 flex-col px-5 py-5 sm:px-10">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" aria-label="CodeMind AI home"><Brand /></Link>
          <Link to="/" className="flex items-center gap-1.5 py-1 text-sm text-muted hover:text-fg">
            <ArrowLeft size={15} />Home
          </Link>
        </header>

        <div className="m-auto w-full max-w-sm py-10">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-xs text-subtle">
          <Lock size={12} />Your reports stay private unless you share them.
        </p>
      </main>

      <aside aria-label="Product preview" className="code-grid hidden min-w-0 flex-col justify-center border-l border-line bg-sidebar p-10 lg:flex">
        <div className="mx-auto w-full max-w-2xl">
          <p className="max-w-md text-xl font-semibold leading-snug tracking-tight">Ask about your code and see the lines behind every answer.</p>
          <div className="mt-6">
            <Workspace />
          </div>
        </div>
      </aside>
    </div>
  );
}

export default AuthLayout;
