import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bug, FolderGit2, MessageSquare, Plus, SquareTerminal, Upload } from "lucide-react";

import api from "../api/api";
import ActivityList from "../components/ActivityList";
import BarList from "../components/charts/BarList";
import ScoreTrend from "../components/charts/ScoreTrend";
import UsageSummary from "../components/UsageSummary";
import ErrorState from "../components/ui/ErrorState";
import PageHeader from "../components/ui/PageHeader";
import Skeleton from "../components/ui/Skeleton";
import { AuthContext } from "../context/auth-context";
import { PROJECTS_ENABLED } from "../features";
import MainLayout from "../layouts/MainLayout";
import { listProjects } from "../services/projects.api";
import { getActivity, listSnippets } from "../services/workspace.api";
import { languageNames } from "../utils/detectLanguage";
import { modeLabels } from "../utils/report";

const RECENT = 5;

const actions = [
  ["/error-solver", "Fix an error", Bug],
  ["/chat", "Ask the assistant", MessageSquare],
  ["/editor", "Open the editor", SquareTerminal],
  ...(PROJECTS_ENABLED ? [["/projects", "Import a project", Upload]] : []),
];

const getStats = () => api.get("/api/review/stats");

// undefined while loading, null when it failed.
function useLoad(request, pick) {
  const [value, setValue] = useState(undefined);

  useEffect(() => {
    request()
      .then(({ data }) => setValue(data[pick]))
      .catch(() => setValue(null));
  }, [request, pick]);

  return value;
}

// A short list with its own loading, failure and empty states.
function Recent({ id, title, to, items, empty, children }) {
  return (
    <section aria-labelledby={id} className="panel min-w-0 overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <h2 id={id} className="text-sm font-semibold text-fg">{title}</h2>
        <Link to={to} className="text-xs font-medium text-accent hover:underline">View all<span className="sr-only"> {title.toLowerCase()}</span></Link>
      </div>
      {items === undefined ? (
        <Skeleton className="m-4 h-20" />
      ) : items === null ? (
        <ErrorState className="m-4">Could not load this. Refresh to try again.</ErrorState>
      ) : items.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted">{empty}</p>
      ) : (
        children(items.slice(0, RECENT))
      )}
    </section>
  );
}

function Row({ to, state, title, detail }) {
  return (
    <li>
      <Link to={to} state={state} className="block px-4 py-2.5 hover:bg-raised">
        <p className="truncate text-sm font-medium text-fg">{title}</p>
        <p className="truncate text-xs text-muted">{detail}</p>
      </Link>
    </li>
  );
}

// The newest thing the user worked on, one click away.
function Continue({ item }) {
  if (!item) return null;

  return (
    <Link to={item.link} className="panel mb-4 flex items-center gap-3 border-accent-strong/40 px-4 py-3 hover:bg-hover">
      <FolderGit2 size={18} className="shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted">Continue working</span>
        <span className="block truncate text-sm font-medium">{item.title || modeLabels[item.mode] || "Your last report"}{item.detail ? ` in ${item.detail}` : ""}</span>
      </span>
      <ArrowRight size={16} className="shrink-0 text-muted" />
    </Link>
  );
}

function Projects() {
  const projects = useLoad(listProjects, "projects");

  return (
    <Recent id="recent-projects" title="Projects" to="/projects" items={projects} empty="No projects yet. Create one to upload a codebase.">
      {(shown) => (
        <ul className="divide-y divide-line">
          {shown.map((project) => (
            <Row
              key={project.id}
              to={`/projects/${project.id}`}
              title={project.name}
              detail={[project.fileCount > 0 ? `${project.fileCount} files` : "No files yet", project.github?.fullName].filter(Boolean).join(" · ")}
            />
          ))}
        </ul>
      )}
    </Recent>
  );
}

function Dashboard() {
  const { user } = useContext(AuthContext);
  const stats = useLoad(getStats, "stats");
  const activity = useLoad(getActivity, "items");
  const snippets = useLoad(listSnippets, "snippets");

  const tiles = [
    ["Total reports", stats?.total],
    ["Last 7 days", stats?.thisWeek],
    ["Avg quality score", stats?.averageScore],
    ["Security risks found", stats?.securityRisks],
  ];

  return (
    <MainLayout>
      <PageHeader
        title={`Welcome back${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
        subtitle="Pick up where you left off."
      >
        <Link to="/reviewer" className="btn btn-primary">
          <Plus size={16} />
          New review
        </Link>
      </PageHeader>

      <nav aria-label="Quick actions" className="mb-4 flex flex-wrap gap-2">
        {actions.map(([to, label, Icon]) => (
          <Link key={to} to={to} className="btn btn-secondary">
            <Icon size={15} />
            {label}
          </Link>
        ))}
      </nav>

      <Continue item={activity?.[0]} />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Recent id="recent-activity" title="Recent activity" to="/activity" items={activity} empty="Nothing yet. Your reviews, snippets and project work will show here.">
          {(shown) => <ActivityList items={shown} />}
        </Recent>

        <div className="grid min-w-0 gap-4">
          {PROJECTS_ENABLED && <Projects />}
          <Recent id="recent-snippets" title="Snippets" to="/snippets" items={snippets} empty="No snippets yet. Save code from the editor to keep it here.">
            {(shown) => (
              <ul className="divide-y divide-line">
                {shown.map((item) => (
                  <Row
                    key={item.id}
                    to="/snippets"
                    title={item.title}
                    detail={`${languageNames[item.language] || item.language} · ${new Date(item.updatedAt).toLocaleDateString()}`}
                  />
                ))}
              </ul>
            )}
          </Recent>
        </div>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <Recent id="saved-reports" title="Saved reports" to="/history" items={stats === undefined ? undefined : stats === null ? null : stats.recent} empty="No reports yet. Every analysis you run is saved here.">
          {(shown) => (
            <ul className="divide-y divide-line">
              {shown.map((item) => (
                <Row key={item.id} to={`/report/${item.id}`} title={modeLabels[item.mode] || item.mode} detail={[languageNames[item.language] || item.language, typeof item.score === "number" && `Score ${item.score}`].filter(Boolean).join(" · ")} />
              ))}
            </ul>
          )}
        </Recent>
        <section aria-labelledby="usage" className="panel p-4">
          <h2 id="usage" className="mb-3 text-sm font-semibold">Today's usage</h2>
          <UsageSummary />
        </section>
      </div>

      <section aria-labelledby="review-stats" className="mt-6">
        <h2 id="review-stats" className="mb-2 text-sm font-semibold text-fg">Your reviews</h2>

        {stats === null && <ErrorState className="mb-4">Could not load your statistics. Refresh to try again.</ErrorState>}

        <dl className="panel grid grid-cols-2 sm:grid-cols-4">
          {tiles.map(([label, value]) => (
            <div key={label} className="px-4 py-3">
              <dt className="text-xs text-muted">{label}</dt>
              <dd data-testid={`stat-${label}`} className="mt-1 text-xl font-semibold text-fg">{value ?? "–"}</dd>
            </div>
          ))}
        </dl>

        {stats?.total > 0 && (
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
            <article className="panel p-4">
              <h3 className="mb-3 text-sm font-semibold text-fg">Quality score trend</h3>
              {stats.scoreTrend.length ? (
                <ScoreTrend points={stats.scoreTrend} />
              ) : (
                <p className="text-sm text-muted">No scored reports yet.</p>
              )}
            </article>
            <article className="panel p-4">
              <h3 className="mb-4 text-sm font-semibold text-fg">Reports by language</h3>
              <BarList items={stats.byLanguage} />
            </article>
            <article className="panel p-4">
              <h3 className="mb-4 text-sm font-semibold text-fg">Reports by tool</h3>
              <BarList items={stats.byMode} labels={modeLabels} />
            </article>
          </div>
        )}
      </section>
    </MainLayout>
  );
}

export default Dashboard;
