import { PROJECTS_ENABLED } from "../../features";
import { Activity, ArrowLeftRight, Braces, Bug, Code2, FolderGit2, Gauge, History, LayoutDashboard, MessageSquare, Settings, SquareTerminal, WandSparkles } from "lucide-react";

export const navGroups = [
  ["Workspace", [
    ["Dashboard", LayoutDashboard, "/dashboard"],
    ...(PROJECTS_ENABLED ? [["Projects", FolderGit2, "/projects"]] : []),
    ["Code Editor", SquareTerminal, "/editor"],
    ["Snippets", Braces, "/snippets"],
  ]],
  ["AI", [
    ["Assistant", MessageSquare, "/chat"],
    ["Code Review", Code2, "/reviewer"],
    ["Error Solver", Bug, "/error-solver"],
    ["Refactor", WandSparkles, "/refactor"],
    ["Translator", ArrowLeftRight, "/translate"],
    ["Complexity", Gauge, "/complexity"],
  ]],
  ["History", [
    ["Saved Reports", History, "/history"],
    ["Activity", Activity, "/activity"],
  ]],
];

export const settingsItem = ["Settings", Settings, "/profile"];

const allItems = [...navGroups.flatMap(([, items]) => items), settingsItem];

export const isActive = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);

// Where the current page sits, for the top bar.
export const pageCrumb = (pathname) => {
  if (pathname.startsWith("/report/")) return { group: "History", name: "Report" };
  const match = allItems.find(([, , path]) => isActive(pathname, path));
  const group = navGroups.find(([, items]) => items.includes(match))?.[0];
  return { group, name: match?.[0] || "CodeMind" };
};

// Screens built around an editor use the whole width.
export const isWidePage = (pathname) => ["/editor", "/reviewer", "/translate"].includes(pathname) || pathname.startsWith("/projects/");
