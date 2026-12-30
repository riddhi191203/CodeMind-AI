export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const countBy = (items, key) =>
  Object.entries(
    items.reduce((counts, item) => {
      const name = item[key] || "unknown";
      counts[name] = (counts[name] || 0) + 1;
      return counts;
    }, {})
  )
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

// `reviews` must be sorted newest first.
export const summarizeReviews = (reviews, now = Date.now()) => {
  const scored = reviews.filter((item) => typeof item.report?.qualityScore === "number");
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;

  return {
    total: reviews.length,
    thisWeek: reviews.filter((item) => new Date(item.createdAt) >= weekAgo).length,
    averageScore: scored.length
      ? Math.round(
          scored.reduce((sum, item) => sum + item.report.qualityScore, 0) / scored.length
        )
      : null,
    securityRisks: reviews.reduce(
      (sum, item) => sum + (item.report?.securityRisks?.length || 0),
      0
    ),
    byLanguage: countBy(reviews, "language"),
    byMode: countBy(
      // Reports saved by older versions used "fix".
      reviews.map((item) => (item.mode === "fix" ? { ...item, mode: "bugfix" } : item)),
      "mode"
    ),
    scoreTrend: scored
      .slice(0, 20)
      .reverse()
      .map((item) => ({ score: item.report.qualityScore, createdAt: item.createdAt })),
    recent: reviews.slice(0, 5).map((item) => ({
      id: item._id,
      language: item.language,
      mode: item.mode,
      score: item.report?.qualityScore ?? null,
      createdAt: item.createdAt,
    })),
  };
};
