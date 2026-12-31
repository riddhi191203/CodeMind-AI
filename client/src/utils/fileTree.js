// Turns a flat list of paths into nested folders, folders first.
export const buildTree = (files) => {
  const root = { folders: new Map(), files: [] };

  for (const file of files) {
    const parts = file.path.split("/");
    let node = root;
    for (const [depth, name] of parts.slice(0, -1).entries()) {
      if (!node.folders.has(name)) {
        node.folders.set(name, { folders: new Map(), files: [], path: parts.slice(0, depth + 1).join("/") });
      }
      node = node.folders.get(name);
    }
    node.files.push({ ...file, name: parts.at(-1) });
  }

  const finish = (node) => ({
    path: node.path || "",
    folders: [...node.folders]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, child]) => ({ name, ...finish(child) })),
    files: node.files.sort((a, b) => a.name.localeCompare(b.name)),
  });

  return finish(root);
};
