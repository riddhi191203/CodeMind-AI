import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Send, Square, Trash2, User } from "lucide-react";
import { motion } from "framer-motion";
import toast from "react-hot-toast";

import { endSession } from "../api/api";
import Markdown from "../components/Markdown";
import Logo from "../components/ui/Logo";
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

  const sendMessage = async (text = message) => {
    const question = text.trim();
    if (!question || loading) return;

    // The whole conversation goes along so follow-up questions make sense.
    const history = [...messages, { role: "user", content: question }];
    const showAnswer = (content) => setMessages([...history, { role: "ai", content }]);

    followRef.current = true;
    setMessages(history);
    setMessage("");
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
      if (error.name !== "AbortError") toast.error(error.message);
    } finally {
      clearTimeout(timer);
      // Show whatever arrived, including after Stop.
      if (answer) showAnswer(answer);
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex h-[calc(100dvh-104px)] flex-col overflow-hidden panel"
      >
        <div className="flex items-center justify-between border-b border-white/10 p-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">AI Chat Assistant</h1>
            <p className="mt-1 text-sm text-slate-400">Follow-up questions keep the context.</p>
          </div>

          <button
            type="button"
            onClick={() => setMessages([])}
            disabled={loading || !messages.length}
            className="btn btn-secondary shrink-0 whitespace-nowrap"
          >
            <Trash2 size={16} />
            New chat
          </button>
        </div>

        <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-auto bg-[#0d0f14] px-4 py-6 [scrollbar-gutter:stable]">
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/15">
                <Logo size={32} />
              </div>
              <h2 className="mt-5 text-2xl font-semibold text-white">
                Start a conversation
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                Ask about debugging, DSA, optimization, architecture, or
                interview preparation.
              </p>
              <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
                {starters.map((starter) => (
                  <button key={starter} type="button" onClick={() => sendMessage(starter)} className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/10">
                    <Logo size={14} mono className="mr-2 align-[-2px] text-indigo-300" />
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mx-auto max-w-4xl space-y-5">
            {messages.map((msg, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`flex min-w-0 max-w-[85%] gap-3 ${
                    msg.role === "user" ? "flex-row-reverse" : "w-full"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      msg.role === "user"
                        ? "bg-violet-600 text-white"
                        : "bg-white/[0.07] text-slate-300"
                    }`}
                  >
                    {msg.role === "user" ? <User size={17} /> : <Logo size={18} />}
                  </div>

                  <div
                    className={`min-w-0 rounded-2xl border px-4 py-3 text-sm leading-6 shadow-lg ${
                      msg.role === "user"
                        ? "border-violet-400/30 bg-violet-600 text-white"
                        : "flex-1 border-white/10 bg-white/[0.06] text-slate-200"
                    }`}
                  >
                    <div data-testid={`message-${msg.role}`}>
                      {msg.role === "user" ? (
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      ) : (
                        <Markdown streaming={loading && index === messages.length - 1}>
                          {msg.content}
                        </Markdown>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {loading && messages.at(-1)?.role === "user" && (
            <div className="mx-auto mt-5 flex max-w-4xl items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.07] text-slate-300">
                <Logo size={18} />
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3">
                <div className="flex gap-2">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 delay-100" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 delay-200" />
                </div>
              </div>
            </div>
          )}

        </div>

        <div className="border-t border-white/10 bg-[#101218] p-4">
          <div className="mx-auto flex max-w-4xl gap-3">
            <input
              type="text"
              placeholder="Ask anything about programming..."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") sendMessage();
              }}
                className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-slate-200 outline-none transition placeholder:text-slate-500 focus:border-violet-400/50"
            />

            <button
              type="button"
              onClick={() => (loading ? abortRef.current?.abort() : sendMessage())}
              aria-label={loading ? "Stop generating" : "Send message"}
              className="bg-violet-600 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg shadow-violet-950/30 transition"
            >
              {loading ? <Square size={18} /> : <Send size={20} />}
            </button>
          </div>
        </div>
      </motion.section>
    </MainLayout>
  );
}

export default Chat;
