import { ArrowLeftRight, Bug, Code2, Gauge, History, LayoutDashboard, MessageSquare, Settings, SquareTerminal, WandSparkles } from "lucide-react";

export const navGroups = [
  ["Overview", [
    ["Dashboard", LayoutDashboard, "/dashboard"],
    ["Saved Reports", History, "/history"],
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
    ["Code Editor", SquareTerminal, "/editor"],
    ["Settings", Settings, "/profile"],
  ]],
];

export const pageName = (pathname) => {
  if (pathname.startsWith("/report/")) return "Report";
  const match = navGroups.flatMap(([, items]) => items).find(([, , path]) => path === pathname);
  return match?.[0] || "Workspace";
};
