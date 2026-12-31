import { useEffect, useRef, useState } from "react";
import { Send, Square, Trash2, TriangleAlert } from "lucide-react";

import Markdown from "../Markdown";

const suggestions = [
  "What does this project do?",
  "Describe the architecture and how the parts connect",
  "Where does execution start?",
];

function Answer({ message, streaming, onOpen }) {
  const { citations = [], unverified = [], missingFiles = [] } = message;

  return (
    <div data-testid="answer">
      {message.content ? <Markdown streaming={streaming}>{message.content}</Markdown> : <p className="text-sm text-slate-500">Reading the code...</p>}

      {citations.length > 0 && (
        <ul aria-label="Sources" className="mt-3 flex flex-wrap gap-1.5">
          {citations.map((citation) => (
            <li key={`${citation.id}:${citation.startLine}-${citation.endLine}`} className="max-w-full">
              <button type="button" onClick={() => onOpen(citation.path, citation)} className="max-w-full cursor-pointer truncate rounded-lg border border-violet-400/30 bg-violet-500/10 px-2 py-1 text-left font-mono text-xs text-violet-200 hover:bg-violet-500/25">
                {citation.id} · {citation.path}:{citation.startLine}-{citation.endLine}
              </button>
            </li>
          ))}
        </ul>
      )}

      {(unverified.length > 0 || missingFiles.length > 0) && (
        <p className="mt-3 flex gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <TriangleAlert size={14} className="mt-0.5 shrink-0" />
          <span className="break-all">
            Check this answer.
            {unverified.length > 0 && ` These citations match nothing it was shown: ${unverified.join(", ")}.`}
            {missingFiles.length > 0 && ` Not found in this project: ${missingFiles.join(", ")}.`}
          </span>
        </p>
      )}
    </div>
  );
}

function AskPanel({ chat, currentPath, disabled, onOpen }) {
  const { conversations, conversationId, messages, asking } = chat;
  const [text, setText] = useState("");
  const [aboutFile, setAboutFile] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    const box = boxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages]);

  const send = async (question = text) => {
    const value = question.trim();
    if (!value || asking || disabled) return;
    setText("");
    const answered = await chat.ask(value, aboutFile && currentPath ? currentPath : undefined);
    if (!answered) setText(value);
  };

  return (
    <>
      <div className="flex gap-2 border-b border-white/10 p-2">
        <select value={conversationId} onChange={(event) => chat.open(event.target.value)} aria-label="Conversation" disabled={asking} className="field min-w-0 flex-1">
          <option value="">New conversation</option>
          {conversations.map((item) => (
            <option key={item.id} value={item.id}>{item.title}</option>
          ))}
        </select>
        {conversationId && (
          <button
            type="button"
            // Deleting is permanent, so it takes a second click.
            onClick={() => {
              if (!confirmDelete) return setConfirmDelete(true);
              setConfirmDelete(false);
              chat.remove();
            }}
            onBlur={() => setConfirmDelete(false)}
            disabled={asking}
            aria-label="Delete conversation"
            className="btn btn-danger px-3"
          >
            {confirmDelete ? "Sure?" : <Trash2 size={15} />}
          </button>
        )}
      </div>

      <div ref={boxRef} className="min-h-0 flex-1 space-y-4 overflow-auto p-3">
        {messages.length === 0 && (
          <div className="pt-6 text-center">
            <p className="text-sm text-slate-400">Ask about this code. Answers cite the files and lines they come from.</p>
            <div className="mt-4 flex flex-col items-center gap-2">
              {suggestions.map((item) => (
                <button key={item} type="button" onClick={() => send(item)} disabled={disabled} className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/10 disabled:opacity-50">
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) =>
          message.role === "user" ? (
            <p key={index} className="ml-8 whitespace-pre-wrap break-words rounded-xl bg-violet-600 px-3 py-2 text-sm text-white">{message.content}</p>
          ) : (
            <Answer key={index} message={message} streaming={asking && index === messages.length - 1} onOpen={onOpen} />
          )
        )}
      </div>

      <div className="border-t border-white/10 p-2">
        {currentPath && (
          <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs text-slate-400">
            <input type="checkbox" checked={aboutFile} onChange={(event) => setAboutFile(event.target.checked)} />
            <span className="truncate">Focus on {currentPath}</span>
          </label>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
            rows={2}
            maxLength={2000}
            placeholder="Ask about this project"
            aria-label="Question"
            className="field min-w-0 flex-1 resize-none"
          />
          <button type="button" onClick={() => (asking ? chat.stop() : send())} disabled={disabled} aria-label={asking ? "Stop" : "Send question"} className="btn btn-primary px-3">
            {asking ? <Square size={16} /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </>
  );
}

export default AskPanel;
