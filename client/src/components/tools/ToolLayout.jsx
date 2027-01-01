import PageHeader from "../ui/PageHeader";
import Resizer from "../ui/Resizer";
import { useStored } from "../../utils/useStored";

// Controls on top, then input and result side by side. Below 1280px they stack.
function ToolLayout({ title, controls, actions, input, result, storageKey }) {
  const [width, setWidth] = useStored(storageKey, 460);

  return (
    <>
      <PageHeader title={title} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {controls}
        <div className="flex gap-2 sm:ml-auto">{actions}</div>
      </div>
      <div style={{ "--result": `${width}px` }} className="flex flex-col gap-3 xl:h-[calc(100dvh-128px)] xl:min-h-[480px] xl:flex-row xl:gap-0">
        <section aria-label="Input" className="panel flex h-[70vh] min-w-0 flex-col divide-y divide-line overflow-hidden xl:h-auto xl:flex-1">
          {input}
        </section>
        <Resizer label="Resize the result" edge="right" width={width} onChange={setWidth} min={320} max={900} className="hidden xl:flex" />
        <section aria-label="Result" className="panel min-h-60 min-w-0 overflow-auto p-4 xl:w-[var(--result)] xl:max-w-[60%] xl:shrink-0">
          {result}
        </section>
      </div>
    </>
  );
}

export default ToolLayout;
