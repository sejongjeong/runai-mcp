const DEPRECATION_REPLACEMENTS: ReadonlyMap<string, string> = new Map([
  // Add known deprecation → replacement mappings as discovered
]);

export function getReplacementKey(operationId: string): string | undefined {
  return DEPRECATION_REPLACEMENTS.get(operationId);
}
