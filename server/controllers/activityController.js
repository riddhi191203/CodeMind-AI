import Review from "../models/Review.js";
import Snippet from "../models/Snippet.js";
import Conversation from "../modules/ai/Conversation.js";
import DebugSession from "../modules/debug/DebugSession.js";
import Document from "../modules/docs/Document.js";
import PullReview from "../modules/github/PullReview.js";
import Project from "../modules/projects/Project.js";
import TestDraft from "../modules/tests/TestDraft.js";

const SIZE = 30;

// For each kind of project work: what to call one, and the project view that shows it.
const projectKinds = [
  ["question", Conversation, "title", "ask", (item) => item.title],
  ["debug", DebugSession, "title", "debug", (item) => item.title],
  ["document", Document, "kind", "docs", (item) => item.kind],
  ["tests", TestDraft, "path", "tests", (item) => item.path],
  ["pull", PullReview, "number status", "pulls", (item) => `#${item.number} (${item.status})`],
];

const latest = (model, filter, select, by = "updatedAt") =>
  model.find(filter).sort({ [by]: -1 }).limit(SIZE).select(`${select} ${by}`).lean();

// The user's recent work from every tool, newest first. Built from the records
// themselves, so deleting something also removes it here.
export const getActivity = async (req, res) => {
  const user = req.user.id;
  const projects = process.env.ENABLE_PROJECTS === "true" ? await Project.find({ user }).select("name").lean() : [];
  const names = new Map(projects.map((project) => [String(project._id), project.name]));

  const [reviews, snippets, ...work] = await Promise.all([
    latest(Review, { user }, "mode language", "createdAt"),
    latest(Snippet, { user }, "title language"),
    ...(projects.length
      ? projectKinds.map(([, model, select]) => latest(model, { project: { $in: projects.map((p) => p._id) } }, `project ${select}`))
      : []),
  ]);

  const items = [
    ...reviews.map((item) => ({ type: "report", mode: item.mode, detail: item.language, at: item.createdAt, link: `/report/${item._id}` })),
    ...snippets.map((item) => ({ type: "snippet", title: item.title, detail: item.language, at: item.updatedAt, link: "/snippets" })),
    ...work.flatMap((records, index) => {
      const [type, , , view, title] = projectKinds[index];
      return records.map((item) => ({
        type,
        title: title(item),
        detail: names.get(String(item.project)),
        at: item.updatedAt,
        link: `/projects/${item.project}?view=${view}`,
      }));
    }),
  ];

  items.sort((a, b) => b.at - a.at);
  res.json({ success: true, items: items.slice(0, SIZE) });
};
