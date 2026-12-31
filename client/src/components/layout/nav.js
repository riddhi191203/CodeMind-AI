import { PROJECTS_ENABLED } from "../../features";
import { Activity, ArrowLeftRight, Braces, Bug, Code2, FolderGit2, Gauge, History, LayoutDashboard, MessageSquare, Settings, SquareTerminal, WandSparkles } from "lucide-react";

export const navGroups = [
  ["Overview", [
    ["Dashboard", LayoutDashboard, "/dashboard"],
    ["Saved Reports", History, "/history"],
    ["Activity", Activity, "/activity"],
  ]],
  ["AI Tools", [
    ["Code Review", Code2, "/reviewer"],
    ["Error Solver", Bug, "/error-solver"],
    ["Refactor", WandSparkles, "/refactor"],
    ["Translator", ArrowLeftRight, "/translate"],
    ["Complexity", Gauge, "/complexity"],
    ["AI Chat", MessageSquare, "/chat"],
  ]],
  ["Workspace", [
    ...(PROJECTS_ENABLED ? [["Projects", FolderGit2, "/projects"]] : []),
    ["Code Editor", SquareTerminal, "/editor"],
    ["Snippets", Braces, "/snippets"],
    ["Settings", Settings, "/profile"],
  ]],
];

export const pageName = (pathname) => {
  if (pathname.startsWith("/report/")) return "Report";
  if (pathname.startsWith("/projects/")) return "Projects";
  const match = navGroups.flatMap(([, items]) => items).find(([, , path]) => path === pathname);
  return match?.[0] || "Workspace";
};
