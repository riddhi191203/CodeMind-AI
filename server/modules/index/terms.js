// The words that code is searched by: identifiers, and the words inside them.
const STOP = new Set(
  "a an and are as at be been by can could did do does for from get got had has have how i if in into is it its me my of on or our should so that the their them then there these this those to us was we were what when where which who why will with would you your explain show tell about please code file files function project work works use used uses".split(" ")
);

// Enough to match "limits", "limiting" and "limiter" with "limit".
const stem = (word) =>
  word.length > 4 ? word.replace(/(ing|ed|er|es|s)$/, "").replace(/e$/, "") || word : word.replace(/(?<=..)s$/, "");

export const termsOf = (text) => {
  const terms = new Set();
  const add = (word) => {
    const lower = word.toLowerCase();
    if (lower.length > 1 && lower.length <= 60 && !STOP.has(lower)) terms.add(stem(lower));
  };

  for (const [word] of text.matchAll(/[A-Za-z][A-Za-z0-9_]*|\d{3,}/g)) {
    add(word);
    const parts = word.split(/_|(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/).filter(Boolean);
    if (parts.length > 1) parts.forEach(add);
  }
  return [...terms];
};
