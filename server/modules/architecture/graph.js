// Works out how the files of a project depend on each other, from the imports
// found while indexing. Nothing here calls the AI or runs project code.
import { posix } from "node:path";

export const GRAPH_LIMITS = { depth: 6, cycles: 50, cycleFiles: 50, ranked: 10 };

// Groups of nodes that can all reach each other (Tarjan's algorithm), with every
// group listed after the groups it depends on. A loop rather than recursion,
// so a very long chain of imports can't overflow the stack.
export const stronglyConnected = (nodes, next) => {
  const index = new Map();
  const low = new Map();
  const open = [];
  const isOpen = new Set();
  const groups = [];

  const visit = (node, work) => {
    index.set(node, index.size);
    low.set(node, index.get(node));
    open.push(node);
    isOpen.add(node);
    work.push({ node, targets: next(node), at: 0 });
  };

  for (const root of nodes) {
    if (index.has(root)) continue;
    const work = [];
    visit(root, work);

    while (work.length) {
      const frame = work[work.length - 1];
      const { node, targets } = frame;

      if (frame.at < targets.length) {
        const target = targets[frame.at++];
        if (!index.has(target)) visit(target, work);
        else if (isOpen.has(target)) low.set(node, Math.min(low.get(node), index.get(target)));
        continue;
      }

      work.pop();
      const parent = work[work.length - 1];
      if (parent) low.set(parent.node, Math.min(low.get(parent.node), low.get(node)));

      if (low.get(node) === index.get(node)) {
        const group = [];
        let member;
        do {
          member = open.pop();
          isOpen.delete(member);
          group.push(member);
        } while (member !== node);
        groups.push(group);
      }
    }
  }
  return groups;
};

// The shortest way from a file back to itself, to show one concrete loop.
const shortestLoop = (start, members, next) => {
  const cameFrom = new Map();
  const queue = [start];

  for (let i = 0; i < queue.length; i++) {
    for (const target of next(queue[i])) {
      if (target === start) {
        const loop = [queue[i]];
        while (loop[0] !== start) loop.unshift(cameFrom.get(loop[0]));
        return loop;
      }
      if (members.has(target) && !cameFrom.has(target)) {
        cameFrom.set(target, queue[i]);
        queue.push(target);
      }
    }
  }
  return [start];
};

const folderOf = (path, depth) => {
  const folder = posix.dirname(path);
  return folder === "." ? "(root)" : folder.split("/").slice(0, depth).join("/");
};

// The first level where enough folders are linked to each other to be worth
// drawing. Separate boxes with no arrows would say nothing.
const suggestedDepth = (files, maxDepth) => {
  for (let depth = 1; depth < maxDepth; depth++) {
    const linked = new Set();
    for (const file of files) {
      const from = folderOf(file.path, depth);
      for (const path of file.imports) {
        const to = folderOf(path, depth);
        if (to !== from) linked.add(from).add(to);
      }
    }
    if (linked.size >= 4) return depth;
  }
  return maxDepth;
};

// Folders as boxes: how many imports cross between them, and the column each
// sits in so that arrows mostly run from left to right.
const folderGraph = (files, depth) => {
  const folders = new Map();
  const folder = (name) => {
    if (!folders.has(name)) folders.set(name, { name, files: 0, targets: new Map() });
    return folders.get(name);
  };

  for (const file of files) {
    const from = folder(folderOf(file.path, depth));
    from.files += 1;
    for (const path of file.imports) {
      const to = folderOf(path, depth);
      if (to !== from.name) from.targets.set(to, (from.targets.get(to) || 0) + 1);
    }
  }

  const names = [...folders.keys()].sort();
  const next = (name) => [...folders.get(name).targets.keys()];
  const groups = stronglyConnected(names, next);
  const groupOf = new Map(groups.flatMap((group, i) => group.map((name) => [name, i])));

  // Groups arrive dependencies first, so going backwards visits importers first.
  const layer = new Array(groups.length).fill(0);
  for (let i = groups.length - 1; i >= 0; i--) {
    for (const name of groups[i]) {
      for (const target of next(name)) {
        const j = groupOf.get(target);
        if (j !== i) layer[j] = Math.max(layer[j], layer[i] + 1);
      }
    }
  }

  return {
    nodes: names.map((name) => ({
      name,
      files: folders.get(name).files,
      layer: layer[groupOf.get(name)],
      inCycle: groups[groupOf.get(name)].length > 1,
    })),
    edges: names.flatMap((from) =>
      [...folders.get(from).targets].map(([to, count]) => ({
        from,
        to,
        count,
        inCycle: groupOf.get(from) === groupOf.get(to),
      }))
    ),
  };
};

export const analyzeArchitecture = (source, { depth } = {}) => {
  const known = new Set(source.map((file) => file.path));
  const files = source
    .map(({ path, language, imports = [] }) => ({
      path,
      language,
      imports: imports.filter((target) => target !== path && known.has(target)).sort(),
      usedBy: 0,
    }))
    .sort((a, b) => a.path.localeCompare(b.path));

  const byPath = new Map(files.map((file) => [file.path, file]));
  const next = (path) => byPath.get(path).imports;
  for (const file of files) for (const target of file.imports) byPath.get(target).usedBy += 1;

  const loops = stronglyConnected([...byPath.keys()], next)
    .filter((group) => group.length > 1)
    .map((group) => group.sort())
    .sort((a, b) => a.length - b.length || a[0].localeCompare(b[0]));

  const top = (value) =>
    files
      .filter((file) => value(file) > 0)
      .sort((a, b) => value(b) - value(a) || a.path.localeCompare(b.path))
      .slice(0, GRAPH_LIMITS.ranked)
      .map((file) => ({ path: file.path, imports: file.imports.length, usedBy: file.usedBy }));

  const paths = [...byPath.keys()];
  const maxDepth = Math.min(
    GRAPH_LIMITS.depth,
    Math.max(1, ...paths.map((path) => path.split("/").length - 1))
  );
  const level = Number.isInteger(depth) && depth >= 1 ? Math.min(depth, maxDepth) : suggestedDepth(files, maxDepth);

  return {
    stats: {
      files: files.length,
      // Only these languages have their imports followed.
      analyzed: files.filter((file) => ["javascript", "typescript", "python"].includes(file.language)).length,
      links: files.reduce((sum, file) => sum + file.imports.length, 0),
      cycles: loops.length,
    },
    cycles: loops.slice(0, GRAPH_LIMITS.cycles).map((group) => ({
      size: group.length,
      files: group.slice(0, GRAPH_LIMITS.cycleFiles),
      loop: shortestLoop(group[0], new Set(group), next),
    })),
    mostUsed: top((file) => file.usedBy),
    mostImports: top((file) => file.imports.length),
    depth: level,
    maxDepth,
    folders: folderGraph(files, level),
    files: files.map(({ path, imports }) => ({ path, imports })),
  };
};
