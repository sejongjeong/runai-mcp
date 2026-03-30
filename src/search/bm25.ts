import type { OperationDescriptor } from "../registry/types.js";
import { tokenizeQuery } from "./tokenizer.js";

interface IndexedDoc {
  readonly key: string;
  readonly terms: readonly string[];
  readonly termFreqs: ReadonlyMap<string, number>;
  readonly length: number;
}

export class BM25Index {
  private readonly docs: readonly IndexedDoc[];
  private readonly idf: ReadonlyMap<string, number>;
  private readonly avgdl: number;
  private readonly k1 = 1.5;
  private readonly b = 0.75;
  private readonly keyToOp: ReadonlyMap<string, OperationDescriptor>;

  constructor(operations: readonly OperationDescriptor[]) {
    const keyMap = new Map<string, OperationDescriptor>();
    const indexed: IndexedDoc[] = [];

    for (const op of operations) {
      keyMap.set(op.key, op);
      const terms = [...op.searchTerms];
      const termFreqs = new Map<string, number>();
      for (const t of terms) {
        termFreqs.set(t, (termFreqs.get(t) ?? 0) + 1);
      }
      indexed.push({
        key: op.key,
        terms,
        termFreqs,
        length: terms.length,
      });
    }

    this.docs = indexed;
    this.keyToOp = keyMap;
    this.avgdl = indexed.length > 0
      ? indexed.reduce((sum, d) => sum + d.length, 0) / indexed.length
      : 1;
    this.idf = this.buildIdf();
  }

  private buildIdf(): Map<string, number> {
    const df = new Map<string, number>();
    for (const doc of this.docs) {
      const seen = new Set<string>();
      for (const term of doc.terms) {
        if (!seen.has(term)) {
          seen.add(term);
          df.set(term, (df.get(term) ?? 0) + 1);
        }
      }
    }

    const n = this.docs.length;
    const idf = new Map<string, number>();
    for (const [term, freq] of df) {
      idf.set(term, Math.log((n - freq + 0.5) / (freq + 0.5) + 1));
    }
    return idf;
  }

  search(query: string, limit: number = 10): readonly ScoredResult[] {
    const queryTerms = tokenizeQuery(query);
    if (queryTerms.length === 0) return [];

    const scored: ScoredResult[] = [];

    for (const doc of this.docs) {
      let score = 0;
      for (const qt of queryTerms) {
        const idf = this.idf.get(qt) ?? 0;
        if (idf === 0) continue;

        const tf = doc.termFreqs.get(qt) ?? 0;
        if (tf === 0) continue;

        const numerator = tf * (this.k1 + 1);
        const denominator = tf + this.k1 * (1 - this.b + this.b * (doc.length / this.avgdl));
        score += idf * (numerator / denominator);
      }

      if (score > 0) {
        scored.push({ key: doc.key, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  }

  getOperation(key: string): OperationDescriptor | undefined {
    return this.keyToOp.get(key);
  }

  get size(): number {
    return this.docs.length;
  }
}

export interface ScoredResult {
  readonly key: string;
  readonly score: number;
}
