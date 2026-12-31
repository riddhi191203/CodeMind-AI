import { BOX, edgePath, layoutFolders } from "../../utils/architecture";

const shorten = (name) => (name.length > 26 ? `…${name.slice(-25)}` : name);

// Folders as boxes, with an arrow from each folder to the ones it imports.
export default function FolderDiagram({ graph, selected, onSelect }) {
  const { boxes, at, width, height } = layoutFolders(graph);
  const touches = (edge) => edge.from === selected || edge.to === selected;
  // The selected folder's arrows are drawn last, so they sit on top.
  const edges = [...graph.edges].sort((a, b) => Number(touches(a)) - Number(touches(b)));

  return (
    <svg width={width} height={height} className="block" role="group" aria-label="Folder dependency diagram">
      <defs>
        {[["plain", "var(--color-subtle)"], ["cycle", "var(--color-danger)"], ["picked", "var(--color-accent)"]].map(([name, color]) => (
          <marker key={name} id={`arrow-${name}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
          </marker>
        ))}
      </defs>

      {edges.map((edge) => {
        const kind = edge.inCycle ? "cycle" : selected && touches(edge) ? "picked" : "plain";
        return (
          <path
            key={`${edge.from}>${edge.to}`}
            d={edgePath(at.get(edge.from), at.get(edge.to))}
            fill="none"
            stroke={{ plain: "var(--color-subtle)", cycle: "var(--color-danger)", picked: "var(--color-accent)" }[kind]}
            strokeWidth={Math.min(1 + Math.log2(edge.count), 4)}
            opacity={selected && !touches(edge) ? 0.15 : 0.8}
            markerEnd={`url(#arrow-${kind})`}
          >
            <title>{`${edge.from} imports ${edge.to} (${edge.count})${edge.inCycle ? ", part of a cycle" : ""}`}</title>
          </path>
        );
      })}

      {boxes.map((box) => (
        <g
          key={box.name}
          role="button"
          tabIndex={0}
          aria-label={`${box.name}, ${box.files} files`}
          aria-pressed={selected === box.name}
          onClick={() => onSelect(box.name)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            onSelect(box.name);
          }}
          className="cursor-pointer"
        >
          <rect x={box.x} y={box.y} width={BOX.width} height={BOX.height} rx="10" fill={selected === box.name ? "var(--color-violet-950)" : "var(--color-raised)"} stroke={box.inCycle ? "var(--color-danger)" : selected === box.name ? "var(--color-accent)" : "var(--color-line-strong)"} />
          <text x={box.x + 12} y={box.y + 20} fill="var(--color-fg)" fontSize="12" fontFamily="monospace">{shorten(box.name)}</text>
          <text x={box.x + 12} y={box.y + 36} fill="var(--color-muted)" fontSize="11">{box.files} {box.files === 1 ? "file" : "files"}</text>
          <title>{box.name}</title>
        </g>
      ))}
    </svg>
  );
}
