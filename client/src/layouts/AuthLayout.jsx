import { Link } from "react-router-dom";
import { GitCompare, LineChart, ShieldCheck } from "lucide-react";

import Brand from "../components/ui/Brand";

const highlights = [
  [ShieldCheck, "Catch risks early", "Every review lists security issues and a quality score."],
  [GitCompare, "Review changes, not guesses", "Compare your code with the AI's version line by line."],
  [LineChart, "See yourself improve", "Your dashboard tracks scores across every report."],
];

function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen bg-[#070918] text-white lg:grid-cols-2">
      <aside className="hidden flex-col justify-between border-r border-white/10 bg-[linear-gradient(160deg,#201a52,#0b1030_55%,#070918)] p-10 lg:flex">
        <Link to="/"><Brand /></Link>
        <ul className="max-w-md space-y-8">
          {highlights.map(([Icon, heading, text]) => (
            <li key={heading} className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-violet-200">
                <Icon size={18} />
              </span>
              <div>
                <p className="font-semibold">{heading}</p>
                <p className="mt-1 text-sm leading-6 text-slate-400">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">Your reports stay private unless you share them.</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 flex justify-center lg:hidden"><Brand /></Link>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}

export default AuthLayout;
