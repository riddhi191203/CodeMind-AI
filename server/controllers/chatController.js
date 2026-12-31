import { buildChatMessages, streamChatCompletion } from "../services/aiService.js";
import { sendAiError } from "../utils/aiError.js";

export const sendMessage = async (req, res) => {
  // `message` is the older single-question form of this request.
  const { messages, message } = req.body;
  const history = buildChatMessages(messages ?? [{ role: "user", content: message }]);

  if (history.at(-1)?.role !== "user") {
    return res.status(400).json({ message: "Message is required" });
  }

  // Stop generating (and paying) if the user presses Stop or leaves.
  const abort = new AbortController();
  res.on("close", () => abort.abort());

  try {
    const completion = await streamChatCompletion({
      messages: history,
      signal: abort.signal,
    });

    res.setHeader("Content-Type", "text/plain; charset=utf-8");

    for await (const chunk of completion) {
      res.write(chunk.choices?.[0]?.delta?.content || "");
    }

    res.end();
  } catch (error) {
    if (abort.signal.aborted) return;

    if (res.headersSent) {
      req.log.error({ err: error }, "Chat stream failed");
      return res.destroy();
    }
    sendAiError(req, res, error, "The AI service is unavailable. Please try again.");
  }
};
