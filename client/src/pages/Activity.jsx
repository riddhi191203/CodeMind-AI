import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity as ActivityIcon, BookOpen, Braces, Bug, FileText, FlaskConical, GitPullRequest, MessageSquare } from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import MainLayout from "../layouts/MainLayout";
import { getActivity } from "../services/workspace.api";
import { modeLabels } from "../utils/report";

const kinds = {
  report: ["Report", FileText],
  snippet: ["Snippet", Braces],
  question: ["Question", MessageSquare],
  debug: ["Debugging", Bug],
  document: ["Document", BookOpen],
  tests: ["Tests", FlaskConical],
  pull: ["Pull request review", GitPullRequest],
};

function ActivityPage() {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getActivity()
      .then(({ data }) => setItems(data.items))
      .catch(() => setFailed(true));
  }, []);

  return (
    <MainLayout>
      <PageHeader title="Activity" subtitle="Your latest work across every tool." />

      {failed ? (
        <p className="text-rose-300">Could not load your activity. Refresh to try again.</p>
      ) : !items ? (
        <div className="h-40 animate-pulse rounded-2xl bg-white/[0.06]" />
      ) : items.length === 0 ? (
        <div className="panel p-12 text-center">
          <ActivityIcon size={36} className="mx-auto text-slate-600" />
          <h2 className="mt-4 text-lg font-semibold text-white">Nothing yet</h2>
          <p className="mt-1 text-sm text-slate-400">Reports, snippets and project work will show here.</p>
        </div>
      ) : (
        <ul className="panel divide-y divide-white/10">
          {items.map((item) => {
            const [label, Icon] = kinds[item.type];
            return (
              <li key={`${item.type}-${item.link}-${item.at}`}>
                <Link to={item.link} className="flex items-center gap-3 p-4 hover:bg-white/5">
                  <Icon size={18} className="shrink-0 text-violet-300" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-white">{item.title || modeLabels[item.mode] || label}</p>
                    <p className="mt-0.5 truncate text-sm text-slate-400">{[label, item.detail].filter(Boolean).join(" · ")}</p>
                  </div>
                  <time dateTime={item.at} className="shrink-0 text-xs text-slate-500">{new Date(item.at).toLocaleDateString()}</time>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </MainLayout>
  );
}

export default ActivityPage;
