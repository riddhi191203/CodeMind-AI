import CodeChunk from "./CodeChunk.js";
import { termsOf } from "./terms.js";

const TESTS = /(^|\/)(tests?|__tests__|e2e|spec)\/|\.(test|spec)\./i;

// Ranks chunks by the words they share with the query. Rare words count for
// more, and a match in the path or symbol name counts for much more.
export const searchChunks = async (project, query, limit = 20) => {
  const terms = termsOf(query);
  if (!terms.length) return [];

  const [total, candidates] = await Promise.all([
    CodeChunk.countDocuments({ project }),
    CodeChunk.find({ project, terms: { $in: terms } }).select("path symbol startLine endLine terms").lean(),
  ]);

  const frequency = new Map(terms.map((term) => [term, 0]));
  for (const chunk of candidates) {
    chunk.termSet = new Set(chunk.terms);
    for (const term of terms) if (chunk.termSet.has(term)) frequency.set(term, frequency.get(term) + 1);
  }

  const wantsTests = terms.includes("test");
  const ranked = candidates
    .map((chunk) => {
      const pathTerms = new Set(termsOf(chunk.path));
      const symbolTerms = new Set(termsOf(chunk.symbol || ""));
      let score = 0;
      for (const term of terms) {
        if (!chunk.termSet.has(term)) continue;
        const rarity = Math.log(1 + total / frequency.get(term));
        score += rarity * (1 + (pathTerms.has(term) ? 2 : 0) + (symbolTerms.has(term) ? 2 : 0));
      }
      // Long chunks match more words by chance.
      score /= Math.log(20 + chunk.terms.length);
      if (!wantsTests && TESTS.test(chunk.path)) score *= 0.5;
      return { id: chunk._id, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const full = await CodeChunk.find({ _id: { $in: ranked.map((item) => item.id) } })
    .select("path symbol startLine endLine text")
    .lean();
  const byId = new Map(full.map((chunk) => [String(chunk._id), chunk]));

  return ranked.map((item) => ({ ...byId.get(String(item.id)), score: item.score }));
};
