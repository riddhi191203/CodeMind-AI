import mongoose from "mongoose";
import { z } from "zod";

// Limits on free text that goes into a prompt, so one request can't use up the
// whole AI token budget. The matching inputs in the client use the same numbers.
export const LIMITS = {
  problemStatement: 2000,
  errorMessage: 4000,
  stackTrace: 8000,
  options: 1000,
  runCode: 50000,
  historyPage: 50,
};

const text = (name, max) =>
  z
    .string({ error: `${name} must be text` })
    .max(max, `${name} must be at most ${max} characters`)
    .optional();

export const reviewBody = z.object({
  code: z.string({ error: "Code must be text" }).optional(),
  language: text("Language", 20),
  mode: text("Mode", 20),
  problemStatement: text("Notes", LIMITS.problemStatement),
  prompt: text("Notes", LIMITS.problemStatement),
  errorMessage: text("Error message", LIMITS.errorMessage),
  stackTrace: text("Stack trace", LIMITS.stackTrace),
  options: z
    .record(z.string(), z.unknown(), { error: "Options must be an object" })
    .refine((value) => JSON.stringify(value).length <= LIMITS.options, "Options are too large")
    .optional(),
});

export const chatBody = z.object({
  messages: z.array(z.unknown(), { error: "Messages must be a list" }).optional(),
  message: z.string({ error: "Message must be text" }).optional(),
});

export const runBody = z.object({
  code: z
    .string({ error: "Code is required" })
    .max(LIMITS.runCode, `Code must be at most ${LIMITS.runCode} characters to run`),
  language: z.string({ error: "Language is required" }),
});

const id = z
  .string({ error: "Choose two reports to compare" })
  .refine((value) => mongoose.isValidObjectId(value), "Invalid report id");

export const compareBody = z.object({ baseId: id, targetId: id });

// A cursor is "<createdAt>_<id>" of the last report on the previous page.
const cursor = z
  .string()
  .transform((value, context) => {
    const [time, lastId] = value.split("_");
    const createdAt = new Date(time);

    if (Number.isNaN(createdAt.getTime()) || !mongoose.isValidObjectId(lastId)) {
      context.addIssue({ code: "custom", message: "Invalid cursor" });
      return z.NEVER;
    }

    return { createdAt, id: lastId };
  });

export const historyQuery = z.object({
  search: z.string({ error: "Search must be text" }).optional(),
  language: z.string({ error: "Language must be text" }).optional(),
  mode: z.string({ error: "Mode must be text" }).optional(),
  limit: z.coerce.number().int().min(1).max(LIMITS.historyPage).optional(),
  cursor: cursor.optional(),
});
