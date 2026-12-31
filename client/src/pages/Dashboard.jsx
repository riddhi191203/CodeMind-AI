import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftRight, ArrowUpRight, Bug, Code2, Gauge, LayoutGrid, MessageSquare, Plus, WandSparkles } from "lucide-react";

import api from "../api/api";
import BarList from "../components/charts/BarList";
import ScoreTrend from "../components/charts/ScoreTrend";
import { AuthContext } from "../context/auth-context";
import MainLayout from "../layouts/MainLayout";
import PageHeader from "../components/ui/PageHeader";
import ErrorState from "../components/ui/ErrorState";
import { modeLabels } from "../utils/report";

const tools = [
  ["/reviewer", "AI Code Review", "Score, suggestions, security and best practices.", Code2],
  ["/error-solver", "Error Solver", "Explain stack traces and ship the fix.", Bug],
  ["/refactor", "Refactor", "Cleaner names, less redundancy, modular code.", WandSparkles],
  ["/translate", "Translator", "Convert code from one language to another.", ArrowLeftRight],
  ["/complexity", "Complexity", "Time and space analysis with growth hints.", Gauge],
  ["/chat", "AI Chat", "Debugging, DSA, architecture and interviews.", MessageSquare],
  ["/history", "Saved Reports", "Search, compare, share and download runs.", LayoutGrid],
];

const card = "panel p-5";

function Dashboard() {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .get("/api/review/stats")
      .then(({ data }) => setStats(data.stats))
      .catch(() => setFailed(true));
  }, []);

  const tiles = [
    ["Total reports", stats?.total],
    ["Last 7 days", stats?.thisWeek],
    ["Avg quality score", stats?.averageScore],
    ["Security risks found", stats?.securityRisks],
  ];

  return (
    <MainLayout>
      <section className="mb-8">
        <PageHeader
          title={`Welcome back${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
          subtitle="Your code quality at a glance."
        >
          <Link to="/reviewer" className="btn btn-primary">
            <Plus size={16} />
            New review
          </Link>
        </PageHeader>

        {failed && <ErrorState className="mb-4">Could not load your statistics. Refresh to try again.</ErrorState>}

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {tiles.map(([label, value]) => (
            <article key={label} className={card}>
              <p className="text-xs font-medium text-slate-400">{label}</p>
              <p data-testid={`stat-${label}`} className="mt-2 text-3xl font-bold text-white">{value ?? "–"}</p>
            </article>
          ))}
        </div>

        {stats?.total > 0 && (
          <div className="mt-3 grid gap-3 xl:grid-cols-2">
            <article className={card}>
              <h2 className="mb-3 text-sm font-semibold text-white">Quality score trend</h2>
              {stats.scoreTrend.length ? (
                <ScoreTrend points={stats.scoreTrend} />
              ) : (
                <p className="text-slate-400">No scored reports yet.</p>
              )}
            </article>
            <article className={card}>
              <h2 className="mb-4 text-sm font-semibold text-white">Reports by language</h2>
              <BarList items={stats.byLanguage} />
            </article>
            <article className={card}>
              <h2 className="mb-4 text-sm font-semibold text-white">Reports by tool</h2>
              <BarList items={stats.byMode} labels={modeLabels} />
            </article>
            <article className={card}>
              <h2 className="mb-3 text-sm font-semibold text-white">Recent reports</h2>
              <ul className="divide-y divide-white/10">
                {stats.recent.map((item) => (
                  <li key={item.id}>
                    <Link to={`/report/${item.id}`} className="flex justify-between gap-3 py-2.5 text-sm text-slate-300 hover:text-white">
                      <span>{modeLabels[item.mode] || item.mode} · {item.language}</span>
                      <span className="font-bold">{item.score ?? "–"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-base font-semibold text-white">Tools</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {tools.map(([path, title, description, Icon]) => (
            <Link key={path} to={path} className="panel group flex gap-4 p-4 transition hover:border-violet-400/40">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                <Icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-white">{title}</h3>
                <p className="mt-1 text-sm leading-5 text-slate-400">{description}</p>
              </div>
              <ArrowUpRight size={16} className="text-slate-600 transition group-hover:text-white" />
            </Link>
          ))}
        </div>
      </section>
    </MainLayout>
  );
}

export default Dashboard;
