import { expandSynonyms } from "./synonyms.js";

const STOP_WORDS = new Set([
  "a", "an", "the", "to", "for", "how", "do", "i",
  "in", "of", "is", "it", "my", "all", "and", "or", "with",
  "on", "at", "by", "from", "that", "this", "be", "are",
  "was", "were", "been", "being", "have", "has", "had",
  "can", "will", "would", "should", "may", "might",
]);

export function tokenizeQuery(query: string): readonly string[] {
  const raw = query
    .toLowerCase()
    .replace(/[^a-z0-9\s\-_]/g, " ")
    .split(/[\s\-_]+/)
    .filter((w) => w.length > 1)
    .filter((w) => !STOP_WORDS.has(w));

  const expanded = expandSynonyms(raw);
  return [...new Set(expanded)];
}
