export const folderOf = (path, depth) => {
  const parts = path.split("/").slice(0, -1);
  return parts.length ? parts.slice(0, depth).join("/") : "(root)";
};

export const MAX_BOXES = 40;
export const BOX = { width: 190, height: 46, gapX: 90, gapY: 14, pad: 8 };

// The folders that fit in the diagram, keeping the most connected ones.
export const visibleFolders = ({ nodes, edges }, limit = MAX_BOXES) => {
  const weight = new Map(nodes.map((node) => [node.name, 0]));
  for (const edge of edges) {
    weight.set(edge.from, weight.get(edge.from) + edge.count);
    weight.set(edge.to, weight.get(edge.to) + edge.count);
  }
  const kept = [...nodes].sort((a, b) => weight.get(b.name) - weight.get(a.name) || a.name.localeCompare(b.name)).slice(0, limit);
  const names = new Set(kept.map((node) => node.name));

  return { nodes: kept, edges: edges.filter((edge) => names.has(edge.from) && names.has(edge.to)), hidden: nodes.length - kept.length };
};

// Places each folder in its column, near the folders that import it.
export const layoutFolders = ({ nodes, edges }) => {
  const layers = [...new Set(nodes.map((node) => node.layer))].sort((a, b) => a - b);
  const placed = new Map();
  let height = 0;

  layers.forEach((layer, column) => {
    const rank = (node) => {
      const above = edges.filter((edge) => edge.to === node.name && placed.has(edge.from)).map((edge) => placed.get(edge.from).y);
      return above.length ? above.reduce((sum, y) => sum + y, 0) / above.length : Number.MAX_SAFE_INTEGER;
    };
    nodes
      .filter((node) => node.layer === layer)
      .map((node) => ({ node, rank: rank(node) }))
      .sort((a, b) => a.rank - b.rank || a.node.name.localeCompare(b.node.name))
      .forEach(({ node }, row) => {
        const x = BOX.pad + column * (BOX.width + BOX.gapX);
        const y = BOX.pad + row * (BOX.height + BOX.gapY);
        placed.set(node.name, { ...node, x, y });
        height = Math.max(height, y + BOX.height);
      });
  });

  return {
    boxes: [...placed.values()],
    at: placed,
    // Room on the right for arrows that bend back within the last column.
    width: layers.length * (BOX.width + BOX.gapX) + BOX.pad,
    height: height + BOX.pad,
  };
};

export const edgePath = (from, to) => {
  const startY = from.y + BOX.height / 2;
  const endY = to.y + BOX.height / 2;
  const startX = from.x + BOX.width;

  if (to.x > from.x) {
    const bend = (to.x - startX) / 2;
    return `M ${startX} ${startY} C ${startX + bend} ${startY}, ${to.x - bend} ${endY}, ${to.x} ${endY}`;
  }
  // Same column (or back again): loop out to the right and into the other box.
  const endX = to.x + BOX.width;
  const out = Math.max(startX, endX) + BOX.gapX * 0.7;
  return `M ${startX} ${startY} C ${out} ${startY}, ${out} ${endY}, ${endX} ${endY}`;
};

// The same diagram as text, for a README or any tool that draws Mermaid.
export const toMermaid = ({ nodes, edges }) => {
  const id = new Map(nodes.map((node, index) => [node.name, `n${index}`]));
  const label = (text) => text.replaceAll('"', "#quot;");

  return [
    "flowchart LR",
    ...nodes.map((node) => `  ${id.get(node.name)}["${label(node.name)}"]`),
    ...edges.map((edge) => `  ${id.get(edge.from)} -->|${edge.count}| ${id.get(edge.to)}`),
  ].join("\n");
};
