import { Link } from "react-router-dom";
import { BookOpen, Braces, Bug, FileText, FlaskConical, GitPullRequest, MessageSquare } from "lucide-react";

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

function ActivityList({ items }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => {
        const [label, Icon] = kinds[item.type];
        return (
          <li key={`${item.type}-${item.link}-${item.at}`}>
            <Link to={item.link} className="flex items-center gap-3 px-4 py-2.5 hover:bg-raised">
              <Icon size={16} className="shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-fg">{item.title || modeLabels[item.mode] || label}</p>
                <p className="truncate text-xs text-muted">{[label, item.detail].filter(Boolean).join(" · ")}</p>
              </div>
              <time dateTime={item.at} className="shrink-0 text-xs text-subtle">{new Date(item.at).toLocaleDateString()}</time>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default ActivityList;
