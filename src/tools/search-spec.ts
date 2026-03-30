import type { BM25Index } from "../search/bm25.js";
import type { OperationDescriptor, SearchResult, Result } from "../registry/types.js";
import { ok, err } from "../registry/types.js";

const DETAIL_THRESHOLD = 2;
const DEFAULT_LIMIT = 10;

interface SearchInput {
  readonly query: string;
  readonly include_deprecated?: boolean;
}

interface SearchResponse {
  readonly results: readonly SearchResult[];
  readonly total: number;
  readonly hint?: string;
}

export function handleSearchSpec(
  index: BM25Index,
  input: SearchInput,
): Result<SearchResponse> {
  const { query, include_deprecated = false } = input;

  if (!query || query.trim().length === 0) {
    return err("query is required");
  }

  const scored = index.search(query.trim(), DEFAULT_LIMIT * 2);

  const filtered = scored
    .map((s) => {
      const op = index.getOperation(s.key);
      return op ? { op, score: s.score } : null;
    })
    .filter((item): item is { op: OperationDescriptor; score: number } => {
      if (!item) return false;
      if (!include_deprecated && item.op.deprecated) return false;
      return true;
    })
    .slice(0, DEFAULT_LIMIT);

  if (filtered.length === 0) {
    return ok({
      results: [],
      total: 0,
      hint: "No matching operations found. Try different keywords or set include_deprecated: true.",
    });
  }

  const includeSchema = filtered.length <= DETAIL_THRESHOLD;
  const results = filtered.map(({ op }) => toSearchResult(op, includeSchema));

  const response: SearchResponse = {
    results,
    total: filtered.length,
  };

  if (!includeSchema && filtered.length > DETAIL_THRESHOLD) {
    return ok({
      ...response,
      hint: "Multiple results found. Use a more specific query to get full request schema, or call the API directly with the operationId.",
    });
  }

  return ok(response);
}

function toSearchResult(op: OperationDescriptor, includeSchema: boolean): SearchResult {
  const base: SearchResult = {
    operationId: op.operationId,
    method: op.method,
    path: op.path,
    summary: op.title,
    pathParams: op.pathParams,
    queryParams: op.queryParams,
    riskLevel: op.riskLevel,
    deprecated: op.deprecated,
    replacementKey: op.replacementKey,
  };

  if (includeSchema && op.requestBody) {
    return { ...base, requestBody: op.requestBody };
  }

  return base;
}
