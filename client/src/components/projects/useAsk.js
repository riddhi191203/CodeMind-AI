import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";

import {
  askProject,
  deleteConversation,
  getConversation,
  listConversations,
} from "../../services/projects.api";

// The conversation state for one project.
export function useAsk(projectId) {
  const [conversations, setConversations] = useState([]);
  const [conversationId, setConversationId] = useState("");
  const [messages, setMessages] = useState([]);
  const [asking, setAsking] = useState(false);
  const abortRef = useRef(null);

  const refreshList = () =>
    listConversations(projectId)
      .then(({ data }) => setConversations(data.conversations))
      .catch(() => {});

  useEffect(() => {
    refreshList();
    // Cancel an in-flight answer when leaving the project.
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = async (id) => {
    abortRef.current?.abort();
    setConversationId(id);
    setMessages([]);
    if (!id) return;
    try {
      const { data } = await getConversation(projectId, id);
      setMessages(data.conversation.messages);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not open the conversation");
    }
  };

  const remove = async () => {
    try {
      await deleteConversation(projectId, conversationId);
      open("");
      refreshList();
    } catch (error) {
      toast.error(error.response?.data?.message || "Delete failed");
    }
  };

  // Returns false if nothing was answered, so the question can be kept.
  const ask = async (question, focusPath) => {
    if (asking) return false;
    const controller = new AbortController();
    abortRef.current = controller;

    const earlier = messages;
    let answer = { role: "ai", content: "" };
    const show = (changes) => {
      answer = { ...answer, ...changes };
      if (!controller.signal.aborted) setMessages([...earlier, { role: "user", content: question }, answer]);
    };

    setAsking(true);
    show({});

    try {
      await askProject(
        projectId,
        { question, conversationId: conversationId || undefined, focusPath },
        {
          signal: controller.signal,
          onEvent: (event) => {
            if (event.type === "delta") show({ content: answer.content + event.text });
            else if (event.type === "error") toast.error(event.message);
            else if (event.type === "done") {
              show({ citations: event.citations, unverified: event.unverified, missingFiles: event.missingFiles });
              if (event.conversationId) setConversationId(event.conversationId);
              refreshList();
            }
          },
        }
      );
      return true;
    } catch (error) {
      if (error.name === "AbortError") return true;
      toast.error(error.message);
      setMessages(earlier);
      return false;
    } finally {
      setAsking(false);
    }
  };

  return { conversations, conversationId, messages, asking, open, remove, ask, stop: () => abortRef.current?.abort() };
}
