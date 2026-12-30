import { Link } from "react-router-dom";
import { ArrowLeft, Lock } from "lucide-react";

import ReviewPreview from "../components/ReviewPreview";
import Brand from "../components/ui/Brand";

function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen bg-[#070918] text-white lg:grid-cols-[1fr_1.1fr]">
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <header className="flex items-center justify-between gap-4">
          <Link to="/"><Brand /></Link>
          <Link to="/" className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
            <ArrowLeft size={15} />Home
          </Link>
        </header>

        <div className="m-auto w-full max-w-sm py-10">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-slate-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <Lock size={12} />Your reports stay private unless you share them.
        </p>
      </main>

      <aside className="code-grid hidden items-center justify-center border-l border-white/10 bg-[radial-gradient(circle_at_50%_20%,rgba(109,94,240,0.22),transparent_60%)] p-10 lg:flex">
        <div className="w-full max-w-lg">
          <p className="text-2xl font-bold leading-snug tracking-tight">Every review shows the problem, the fix and the reason.</p>
          <p className="mb-8 mt-3 text-sm leading-6 text-slate-400">Compare the changes line by line, save the report and watch your quality score over time.</p>
          <ReviewPreview />
        </div>
      </aside>
    </div>
  );
}

export default AuthLayout;
