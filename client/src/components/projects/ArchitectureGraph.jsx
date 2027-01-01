import { useMemo, useRef, useState } from "react";
import { Background, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Maximize2, Search } from "lucide-react";

import { BOX, layoutFolders } from "../../utils/architecture";

// A guess from the folder's name, used only for colour.
const kinds = [
  ["Tests", /(^|\/)(tests?|__tests__|spec|e2e)(\/|$)/i, "var(--color-warning)"],
  ["Configuration", /(^|\/)(config|settings|env)(\/|$)/i, "var(--color-muted)"],
  ["Frontend", /(^|\/)(client|frontend|web|components|pages|views)(\/|$)/i, "var(--color-info)"],
  ["Backend", /(^|\/)(server|backend|api|routes|controllers|models|services)(\/|$)/i, "var(--color-success)"],
];
const colorOf = (name) => kinds.find(([, test]) => test.test(name))?.[2] || "var(--color-line-strong)";

function FolderNode({ data, selected }) {
  return (
    <div
      style={{ width: BOX.width, borderLeftColor: data.color }}
      className={`rounded-md border border-l-4 bg-raised px-2.5 py-1.5 ${selected ? "border-accent" : data.inCycle ? "border-danger" : "border-line-strong"} ${data.faded ? "opacity-30" : ""}`}
    >
      <Handle type="target" position={Position.Left} className="!border-0 !bg-line-strong" isConnectable={false} />
      <p className="truncate font-mono text-xs text-fg" title={data.name}>{data.name}</p>
      <p className="text-[11px] text-muted">{data.files} {data.files === 1 ? "file" : "files"}{data.inCycle ? " · mutual imports" : ""}</p>
      <Handle type="source" position={Position.Right} className="!border-0 !bg-line-strong" isConnectable={false} />
    </div>
  );
}

const nodeTypes = { folder: FolderNode };

function Graph({ graph, selected, onSelect }) {
  const flow = useReactFlow();
  const frame = useRef(null);
  const [query, setQuery] = useState("");

  const layout = useMemo(() => layoutFolders(graph), [graph]);
  const touches = (edge) => edge.from === selected || edge.to === selected;
  const linked = new Set(graph.edges.filter(touches).flatMap((edge) => [edge.from, edge.to]));
  const wanted = query.trim().toLowerCase();

  // The state holds the sizes React Flow measures; without them nothing is drawn.
  const [placed, , onNodesChange] = useNodesState(
    layout.boxes.map((box) => ({
      id: box.name,
      type: "folder",
      position: { x: box.x, y: box.y },
      ariaLabel: `${box.name}, ${box.files} files`,
      data: { ...box, color: colorOf(box.name) },
    }))
  );
  const nodes = placed.map((node) => ({
    ...node,
    selected: selected === node.id,
    data: {
      ...node.data,
      faded: wanted ? !node.id.toLowerCase().includes(wanted) : Boolean(selected) && selected !== node.id && !linked.has(node.id),
    },
  }));

  // Also covers selecting a folder with the keyboard.
  const change = (changes) => {
    onNodesChange(changes);
    const chosen = placed.find((node) => changes.getForNode(node.id).some((item) => item.type === "select" && item.selected));
    if (chosen) onSelect(chosen.id);
  };

  const edges = graph.edges.map((edge) => {
    const picked = selected && touches(edge);
    const color = edge.inCycle ? "var(--color-danger)" : picked ? "var(--color-accent)" : "var(--color-subtle)";
    return {
      id: `${edge.from}>${edge.to}`,
      source: edge.from,
      target: edge.to,
      label: picked ? String(edge.count) : undefined,
      ariaLabel: `${edge.from} imports ${edge.to}, ${edge.count} times${edge.inCycle ? ", mutual" : ""}`,
      zIndex: picked ? 1 : 0,
      markerEnd: { type: MarkerType.ArrowClosed, color },
      style: { stroke: color, strokeWidth: Math.min(1 + Math.log2(edge.count), 4), opacity: selected && !picked ? 0.12 : 0.7 },
    };
  });

  const find = (event) => {
    event.preventDefault();
    const hit = nodes.find((node) => node.id.toLowerCase().includes(wanted));
    if (!hit) return;
    onSelect(hit.id);
    flow.setCenter(hit.position.x + BOX.width / 2, hit.position.y + BOX.height / 2, { zoom: 1, duration: 250 });
  };

  return (
    <div ref={frame} className="panel flex h-[65dvh] min-h-96 flex-col overflow-hidden bg-canvas">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface p-2">
        <form onSubmit={find} className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Find a folder" placeholder="Find a folder, then press Enter" className="field pl-8" />
        </form>
        <ul aria-label="Legend" className="flex flex-wrap items-center gap-x-3 text-xs text-muted">
          {kinds.map(([name, , color]) => (
            <li key={name} className="flex items-center gap-1"><span aria-hidden="true" style={{ background: color }} className="h-2.5 w-1 rounded-full" />{name}</li>
          ))}
          <li className="flex items-center gap-1"><span aria-hidden="true" className="h-0.5 w-3 bg-danger" />Mutual imports</li>
        </ul>
        <button type="button" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : frame.current.requestFullscreen?.())} className="btn btn-secondary ml-auto">
          <Maximize2 size={14} />
          Fullscreen
        </button>
      </div>
      <div className="min-h-0 flex-1">
        <ReactFlow
          className="dark"
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodeClick={(_, node) => onSelect(node.id === selected ? "" : node.id)}
          onPaneClick={() => onSelect("")}
          onNodesChange={change}
          nodesDraggable={false}
          nodesConnectable={false}
          // Large projects draw only what is on screen.
          onlyRenderVisibleElements={nodes.length > 30}
          fitView
          minZoom={0.15}
        >
          <Background />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable nodeColor={(node) => node.data.color} className="max-sm:!hidden" />
        </ReactFlow>
      </div>
    </div>
  );
}

export default function ArchitectureGraph(props) {
  return (
    <ReactFlowProvider>
      {/* Redrawn and refitted when the folder detail changes. */}
      <Graph key={props.graph.nodes.map((node) => node.name).join()} {...props} />
    </ReactFlowProvider>
  );
}
