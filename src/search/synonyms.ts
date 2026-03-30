const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ["job", "workload"],
  ["submit", "create"],
  ["remove", "delete"],
  ["stop", "suspend"],
  ["start", "resume"],
  ["show", "get", "list"],
  ["edit", "update", "patch"],
  ["gpu", "compute", "resource"],
  ["cred", "credential", "credentials"],
  ["env", "environment"],
  ["ns", "namespace", "project"],
  ["dept", "department"],
  ["perms", "permissions", "access-rules"],
  ["sa", "service-account"],
  ["role", "roles", "rbac"],
  ["quota", "resources", "allocation"],
  ["node", "nodes"],
  ["cluster", "clusters"],
  ["train", "training"],
  ["infer", "inference"],
  ["template", "templates"],
  ["policy", "policies"],
  ["secret", "secrets"],
];

const synonymMap: Map<string, readonly string[]> = new Map();

for (const group of SYNONYM_GROUPS) {
  for (const word of group) {
    const others = group.filter((w) => w !== word);
    const existing = synonymMap.get(word) ?? [];
    synonymMap.set(word, [...new Set([...existing, ...others])]);
  }
}

export function expandSynonyms(terms: readonly string[]): readonly string[] {
  const expanded = new Set(terms);
  for (const term of terms) {
    const synonyms = synonymMap.get(term);
    if (synonyms) {
      for (const syn of synonyms) {
        expanded.add(syn);
      }
    }
  }
  return [...expanded];
}
