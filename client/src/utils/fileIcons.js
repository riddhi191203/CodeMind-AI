import { File, FileCode, FileCog, FileJson, FileText, Image, Palette } from "lucide-react";

const groups = [
  [FileCode, "text-info", ["js", "jsx", "ts", "tsx", "mjs", "cjs", "py", "java", "go", "rb", "rs", "php", "c", "h", "cpp", "hpp", "cs", "swift", "kt", "sh", "sql", "html", "vue", "svelte"]],
  [FileJson, "text-warning", ["json"]],
  [Palette, "text-accent", ["css", "scss", "sass", "less"]],
  [FileText, "text-muted", ["md", "mdx", "txt", "rst"]],
  [FileCog, "text-subtle", ["yml", "yaml", "toml", "ini", "env", "xml", "lock"]],
  [Image, "text-success", ["svg", "png", "jpg", "jpeg", "gif", "webp", "ico"]],
];

export const fileIcon = (path) => {
  const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  const group = groups.find(([, , extensions]) => extensions.includes(extension));
  return group ? { Icon: group[0], color: group[1] } : { Icon: File, color: "text-subtle" };
};
