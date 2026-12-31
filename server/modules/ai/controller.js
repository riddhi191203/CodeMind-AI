import mongoose from "mongoose";

import { reject } from "../../middleware/validate.js";
import { streamAnswer } from "../../services/aiService.js";
import { sendAiError } from "../../utils/aiError.js";
import CodeChunk from "../index/CodeChunk.js";
import { searchChunks } from "../index/search.js";
import { checkCitations, citationStream } from "./citations.js";
import { buildContext, buildMessages } from "./context.js";
import Conversation from "./Conversation.js";

export const ASK_LIMITS = { question: 2000, conversations: 30, messages: 100, history: 4, historyChars: 1500 };

const findConversation = (req, id) =>
  mongoose.isValidObjectId(id) ? Conversation.findOne({ _id: id, project: req.project._id }) : null;

const missing = (res) => res.status(404).json({ success: false, message: "Conversation not found" });

export const search = async (req, res) => {
  const query = req.query.q;
  if (typeof query !== "string" || !query.trim()) return reject(res, "Type something to search for");

  const results = await searchChunks(req.project._id, query.slice(0, 200), 20);
  res.json({
    success: true,
    results: results.map(({ path, symbol, startLine, endLine, text }) => ({
      path,
      symbol,
      startLine,
      endLine,
      snippet: text.split("\n").slice(0, 3).join("\n").slice(0, 300),
    })),
  });
};

export const listConversations = async (req, res) => {
  const conversations = await Conversation.find({ project: req.project._id })
    .select("title updatedAt")
    .sort({ updatedAt: -1 })
    .lean();
  res.json({ success: true, conversations: conversations.map(({ _id, title, updatedAt }) => ({ id: _id, title, updatedAt })) });
};

export const getConversation = async (req, res) => {
  const conversation = await findConversation(req, req.params.conversationId);
  if (!conversation) return missing(res);
  res.json({ success: true, conversation: { id: conversation._id, title: conversation.title, messages: conversation.messages } });
};

export const deleteConversation = async (req, res) => {
  const conversation = await findConversation(req, req.params.conversationId);
  if (!conversation) return missing(res);
  await conversation.deleteOne();
  res.json({ success: true });
};

// Streams one JSON object per line: the sources, then the answer as it is
// written, then the citations that held up.
export const ask = async (req, res) => {
  const { question, conversationId, focusPath } = req.body;
  const project = req.project._id;

  let conversation = null;
  if (conversationId) {
    conversation = await findConversation(req, conversationId);
    if (!conversation) return missing(res);
    if (conversation.messages.length >= ASK_LIMITS.messages) {
      return reject(res, "This conversation is full. Start a new one.");
    }
  } else if ((await Conversation.countDocuments({ project })) >= ASK_LIMITS.conversations) {
    return reject(res, `A project keeps ${ASK_LIMITS.conversations} conversations. Delete one to start another.`);
  }

  if (!(await CodeChunk.exists({ project }))) {
    return reject(res, "This project isn't indexed yet. Upload its ZIP (again) first.");
  }

  const context = await buildContext(project, question, focusPath);
  const history = (conversation?.messages || []).slice(-ASK_LIMITS.history).map((message) => ({
    role: message.role === "ai" ? "assistant" : "user",
    content: message.content.slice(0, ASK_LIMITS.historyChars),
  }));

  // Stop generating (and paying) if the user presses Stop or leaves.
  const abort = new AbortController();
  res.on("close", () => abort.abort());

  const send = (event) => res.write(`${JSON.stringify(event)}\n`);
  let answer = "";
  const citations = citationStream();
  const write = (text) => {
    if (!text) return;
    answer += text;
    send({ type: "delta", text });
  };

  try {
    const stream = await streamAnswer({ messages: buildMessages({ question, history, context }), signal: abort.signal });

    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    send({
      type: "sources",
      sources: context.sources.map(({ id, path, startLine, endLine, symbol }) => ({ id, path, startLine, endLine, symbol })),
    });

    for await (const chunk of stream) {
      write(citations.push(chunk.choices?.[0]?.delta?.content || ""));
    }
    write(citations.flush());
  } catch (error) {
    if (!abort.signal.aborted) {
      if (!res.headersSent) return sendAiError(req, res, error, "The AI service is unavailable. Please try again.");
      req.log.error({ err: error }, "Answer stream failed");
      send({ type: "error", message: "The answer was cut off. Please ask again." });
      return res.end();
    }
  }

  if (!answer) return res.end();

  const checked = checkCitations(answer, context.sources, context.paths);
  try {
    conversation ??= new Conversation({ project, title: question.slice(0, 80) });
    conversation.messages.push({ role: "user", content: question }, { role: "ai", content: answer, ...checked });
    await conversation.save();
  } catch (error) {
    req.log.error({ err: error }, "Could not save the conversation");
  }

  if (!abort.signal.aborted) {
    send({ type: "done", conversationId: conversation?._id, ...checked });
    res.end();
  }
};
