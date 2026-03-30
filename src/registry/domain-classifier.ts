const TAG_TO_DOMAIN: ReadonlyMap<string, string> = new Map([
  // workloads
  ["Trainings", "workloads"],
  ["Workspaces", "workloads"],
  ["Inferences", "workloads"],
  ["Distributed", "workloads"],
  ["Distributed Inferences", "workloads"],
  ["NVIDIA NIM", "workloads"],
  ["Workloads-API", "workloads"],
  ["Workloads V2", "workloads"],
  ["Workloads batch", "workloads"],
  ["Pods", "workloads"],
  ["Events", "workloads"],
  ["Revisions", "workloads"],
  ["Workloads", "workloads"],
  // clusters
  ["Clusters", "clusters"],
  ["Storage Classes", "clusters"],
  // nodes
  ["Nodes", "nodes"],
  ["NodePools", "nodes"],
  ["Node Pools", "nodes"],
  ["Network Topologies", "nodes"],
  // organization
  ["Projects", "organization"],
  ["Departments", "organization"],
  ["Org unit", "organization"],
  ["Reports", "organization"],
  ["Organizations", "organization"],
  // authorization
  ["Roles", "authorization"],
  ["Access rules", "authorization"],
  ["Permissions", "authorization"],
  ["Service Accounts", "authorization"],
  ["Access Keys", "authorization"],
  ["Applications", "authorization"],
  ["User Applications", "authorization"],
  ["Me", "authorization"],
  ["Authentication and Authorization", "authorization"],
  // assets
  ["Compute", "assets"],
  ["Credentials", "assets"],
  ["Datasources", "assets"],
  ["ConfigMap", "assets"],
  ["Git", "assets"],
  ["HostPath", "assets"],
  ["NFS", "assets"],
  ["PVC", "assets"],
  ["S3", "assets"],
  ["Secret", "assets"],
  ["Environment", "assets"],
  ["Registry", "assets"],
  ["Template", "assets"],
  ["Workload assets", "assets"],
  // policies
  ["Policy", "policies"],
  ["Policies", "policies"],
  // templates
  ["Workload templates", "templates"],
  ["Workload properties", "templates"],
  // notifications
  ["NotificationChannels", "notifications"],
  ["Subscriptions", "notifications"],
  ["Notification State", "notifications"],
  ["Notification Types", "notifications"],
  ["Email", "notifications"],
  ["Slack", "notifications"],
  ["Notifications", "notifications"],
  // datavolumes
  ["Datavolumes-API", "datavolumes"],
  ["Datavolumes", "datavolumes"],
  // users
  ["Users", "users"],
  ["Tokens", "users"],
  ["Idps", "users"],
  ["Logo", "users"],
  ["Tenant", "users"],
  // settings
  ["Settings", "settings"],
  ["Storage Class Configuration", "settings"],
  ["AuditLogs", "settings"],
  ["Audit", "settings"],
  // ai-apps
  ["AI Applications", "ai-apps"],
  // cli
  ["Researcher Command Line Interface", "cli"],
  ["Researcher Command Line Interface Deprecated", "cli"],
]);

export function classifyDomain(tags: readonly string[]): string {
  for (const tag of tags) {
    const domain = TAG_TO_DOMAIN.get(tag);
    if (domain) return domain;
  }
  return "other";
}
