import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { RotateCcw, Send, Square, Trash2 } from "lucide-react";

import { endSession } from "../api/api";
import Markdown from "../components/Markdown";
import ErrorState from "../components/ui/ErrorState";
import PageHeader from "../components/ui/PageHeader";
import MainLayout from "../layouts/MainLayout";

const starters = [
  "Explain closures in JavaScript with an example",
  "How do I approach a sliding window problem?",
  "What is the difference between SQL and NoSQL?",
];

function Chat() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);
  // Follow new text only while the reader is already at the bottom.
  const followRef = useRef(true);
  const abortRef = useRef(null);

  // Cancel an in-flight answer when leaving the page.
  useEffect(() => () => abortRef.current?.abort(), []);

  useLayoutEffect(() => {
    const box = scrollRef.current;
    // Jump, don't animate: a smooth scroll restarted on every update stutters.
    if (box && followRef.current) box.scrollTop = box.scrollHeight;
  }, [messages, loading]);

  const handleScroll = () => {
    const box = scrollRef.current;
    followRef.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  };

  const sendMessage = (text = message) => {
    const question = text.trim();
    if (!question || loading) return;
    setMessage("");
    // The whole conversation goes along so follow-up questions make sense.
    respond([...messages, { role: "user", content: question }]);
  };

  // Also used to retry, with the same history.
  const respond = async (history) => {
    const showAnswer = (content) => setMessages([...history, { role: "ai", content }]);

    followRef.current = true;
    setMessages(history);
    setError("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let answer = "";
    let timer = null;

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("codemind-token")}`,
        },
        // The server only reads the latest 12, and long chats would exceed its size limit.
        body: JSON.stringify({ messages: history.slice(-12) }),
        signal: controller.signal,
      });

      if (response.status === 401) return endSession();

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Chat request failed");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        answer += decoder.decode(value, { stream: true });
        // Redraw at most about 12 times a second, however fast text arrives.
        timer ??= setTimeout(() => {
          timer = null;
          showAnswer(answer);
        }, 80);
      }
    } catch (error) {
      if (error.name !== "AbortError") setError(error.message);
    } finally {
      clearTimeout(timer);
      // Show whatever arrived, including after Stop.
      if (answer) showAnswer(answer);
      setLoading(false);
    }
  };

  const newChat = () => {
    setMessages([]);
    setError("");
  };

  // The history without whatever arrived of a failed answer.
  const unanswered = () => (messages.at(-1)?.role === "ai" ? messages.slice(0, -1) : messages);

  return (
    <MainLayout>
      <PageHeader title="Assistant" />

      <section className="panel flex h-[calc(100dvh-80px)] min-h-[360px] flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-3 py-2">
          <p className="truncate text-xs text-muted">Follow-up questions keep the context. Chats are not saved.</p>
          <button type="button" onClick={newChat} disabled={loading || !messages.length} className="btn btn-secondary shrink-0">
            <Trash2 size={15} />
            New chat
          </button>
        </div>

        <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-auto bg-canvas px-4 py-4 [scrollbar-gutter:stable]">
          {messages.length === 0 && (
            <div className="flex min-h-full flex-col items-center justify-center text-center">
              <h2 className="text-base font-semibold text-fg">Start a conversation</h2>
              <p className="mt-1 max-w-md text-sm text-muted">Ask about debugging, DSA, optimization, architecture or interview preparation.</p>
              <div className="mt-4 flex max-w-2xl flex-wrap justify-center gap-2">
                {starters.map((starter) => (
                  <button key={starter} type="button" onClick={() => sendMessage(starter)} className="btn btn-secondary h-auto whitespace-normal">
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mx-auto max-w-3xl space-y-4">
            {messages.map((msg, index) => (
              <div key={index} className={msg.role === "user" ? "rounded-lg border border-line bg-raised px-3 py-2" : "px-1"}>
                <p className="mb-1 text-xs font-semibold text-subtle">{msg.role === "user" ? "You" : "CodeMind"}</p>
                <div data-testid={`message-${msg.role}`} className="min-w-0 text-sm leading-6 text-fg">
                  {msg.role === "user" ? (
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  ) : (
                    <Markdown streaming={loading && index === messages.length - 1}>{msg.content}</Markdown>
                  )}
                </div>
              </div>
            ))}

            {loading && messages.at(-1)?.role === "user" && (
              <p role="status" className="animate-pulse px-1 text-sm text-muted">Thinking...</p>
            )}

            {error && (
              <div className="flex flex-wrap items-center gap-2">
                <ErrorState className="min-w-0 flex-1">{error}</ErrorState>
                <button type="button" onClick={() => respond(unanswered())} className="btn btn-secondary">
                  <RotateCcw size={15} />
                  Retry
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-line p-3">
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  sendMessage();
                }
              }}
              rows={Math.min(8, message.split("\n").length)}
              placeholder="Ask anything about programming..."
              aria-label="Message"
              aria-describedby="chat-keys"
              className="field min-w-0 flex-1 resize-none leading-6"
            />
            <button
              type="button"
              onClick={() => (loading ? abortRef.current?.abort() : sendMessage())}
              aria-label={loading ? "Stop generating" : "Send message"}
              className="btn btn-primary h-9 px-3"
            >
              {loading ? <Square size={16} /> : <Send size={16} />}
            </button>
          </div>
          <p id="chat-keys" className="mx-auto mt-1 max-w-3xl text-xs text-subtle">Enter sends, Shift+Enter adds a line.</p>
        </div>
      </section>
    </MainLayout>
  );
}

export default Chat;
