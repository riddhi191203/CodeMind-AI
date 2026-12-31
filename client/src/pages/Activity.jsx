import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity as ActivityIcon, BookOpen, Braces, Bug, FileText, FlaskConical, GitPullRequest, MessageSquare } from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import Skeleton from "../components/ui/Skeleton";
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
        <ErrorState>Could not load your activity. Refresh to try again.</ErrorState>
      ) : !items ? (
        <Skeleton />
      ) : items.length === 0 ? (
        <EmptyState icon={ActivityIcon} title="Nothing yet">Reports, snippets and project work will show here.</EmptyState>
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
