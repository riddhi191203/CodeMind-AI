import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { PrismAsyncLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";

// Models often put <br> inside table cells, which Markdown would print as text.
const tidy = (text) =>
  text.replace(/^\|.*\|[ \t]*$/gm, (row) => row.replace(/<br\s*\/?>/gi, " "));

// An HTML element with our classes. `node` is react-markdown's, not a DOM attribute.
const styled = (Tag, className, extra) =>
  function Styled(props) {
    const attributes = { ...props, ...extra };
    delete attributes.node;
    return <Tag className={className} {...attributes} />;
  };

const Table = styled("table", "w-full border-collapse text-left");

const components = {
  h1: styled("h2", "mb-3 mt-6 border-b border-white/10 pb-2 text-lg font-bold text-white"),
  h2: styled("h3", "mb-2 mt-6 text-base font-semibold text-violet-300"),
  h3: styled("h4", "mb-2 mt-5 text-sm font-semibold text-white"),
  h4: styled("h5", "mb-2 mt-4 text-sm font-semibold text-slate-200"),
  p: styled("p", "my-3"),
  ul: styled("ul", "my-3 list-disc space-y-1.5 pl-5 marker:text-violet-400"),
  ol: styled("ol", "my-3 list-decimal space-y-1.5 pl-5 marker:text-violet-300"),
  blockquote: styled("blockquote", "my-4 border-l-2 border-violet-400 pl-4 text-slate-400"),
  th: styled("th", "border-b border-white/10 bg-white/5 px-3 py-2 font-semibold text-white"),
  td: styled("td", "border-t border-white/10 px-3 py-2 align-top"),
  code: styled("code", "break-words rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.9em] text-violet-200"),
  a: styled("a", "text-violet-300 underline", { target: "_blank", rel: "noreferrer" }),
  hr: () => <hr className="my-5 border-white/10" />,
  // Never load images named by AI output or a shared report: the request would
  // tell a stranger's server who is reading, and could carry data in its address.
  img: ({ alt }) => <span className="text-slate-500">[image{alt ? `: ${alt}` : ""}]</span>,
  table: (props) => (
    <div className="my-4 overflow-x-auto rounded-lg border border-white/10">
      <Table {...props} />
    </div>
  ),
  // Covers every fenced block, with or without a language.
  pre: ({ node }) => {
    const code = node.children[0];
    const language = /language-([\w+#-]+)/.exec(code?.properties?.className?.[0] || "")?.[1];

    return (
      <div className="my-4 overflow-hidden rounded-lg border border-white/10 bg-[#0b1120]">
        {language && (
          <div className="border-b border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            {language}
          </div>
        )}
        <SyntaxHighlighter
          style={vscDarkPlus}
          language={language || "text"}
          customStyle={{ margin: 0, padding: 16, background: "transparent", fontSize: 13, lineHeight: 1.7 }}
        >
          {(code?.children?.[0]?.value || "").replace(/\n$/, "")}
        </SyntaxHighlighter>
      </div>
    );
  },
};

// While an answer streams in, code stays plain: highlighting it again on every
// update is slow and makes the screen flicker.
const streamingComponents = {
  ...components,
  pre: styled("pre", "my-4 overflow-x-auto rounded-lg border border-white/10 bg-[#0b1120] p-4 text-[13px] leading-[1.7] text-slate-200 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit"),
};

function Markdown({ children, streaming = false }) {
  return (
    <div className="min-w-0 break-words text-sm leading-7 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={streaming ? streamingComponents : components}>
        {tidy(children || "")}
      </ReactMarkdown>
    </div>
  );
}

// Memoised so finished messages are not re-rendered while a new one streams.
export default memo(Markdown);
