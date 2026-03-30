import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { BM25Index } from "./search/bm25.js";
import type { AppConfig } from "./utils/config.js";
import { handleSearchSpec } from "./tools/search-spec.js";
import { handleCallApi } from "./tools/call-api.js";
import { handleResolveNames } from "./tools/resolve-names.js";
import { handleExecuteCli } from "./tools/execute-cli.js";
import { createHttpClient } from "./api/http-client.js";

const SERVER_INSTRUCTIONS = `
This MCP server manages NVIDIA Run:AI infrastructure.
Search these tools when the user wants to create, inspect, update, delete, diagnose, or govern
Run:AI entities: clusters, node pools, GPU nodes, projects, departments, workloads (training,
inference, workspace, distributed), policies, assets, credentials, service accounts, access keys,
roles, access rules, reports, audit logs, metrics, telemetry, notifications, datavolumes, templates.

Workflow: search_runai_api_spec → resolve_runai_names (if IDs needed) → call_runai_api.
For local-session operations (port-forward, exec, logs, attach): use execute_runai_cli.
Always prefer API over CLI for overlapping functionality.
DELETE operations require confirm_destructive: true.
`;

interface CliStatus {
  readonly available: boolean;
  readonly path: string;
  readonly version?: string;
}

export function createServer(
  config: AppConfig,
  index: BM25Index,
  cliStatus: CliStatus,
): McpServer {
  const server = new McpServer(
    {
      name: "runai-mcp-server",
      version: "0.1.0",
    },
    {
      instructions: SERVER_INSTRUCTIONS,
    },
  );

  const httpClient = createHttpClient(config);

  // Tool 1: search_runai_api_spec
  server.registerTool(
    "search_runai_api_spec",
    {
      title: "Search Run:AI API Spec",
      description:
        "NVIDIA Run:AI OpenAPI 스펙을 검색하여 특정 작업에 필요한 API 엔드포인트, HTTP 메서드, 요청 스키마를 찾습니다. " +
        "Run:AI의 모든 API를 커버합니다: " +
        "워크로드(workloads): training, inference, workspace, distributed(MPI/PyTorch/JAX/TensorFlow/XGBoost) 생성/조회/삭제/중지(suspend)/재개(resume), pod 목록, 이벤트, 메트릭 | " +
        "클러스터(clusters): 생성/조회/삭제, GPU 메트릭, 설치 정보, 스토리지 클래스 | " +
        "노드(nodes)/노드풀(node-pools): GPU/CPU 리소스 현황, 텔레메트리, 메트릭 | " +
        "조직: 프로젝트(projects), 부서(departments), 리소스 할당(quota), 우선순위, 리포트 | " +
        "인증/권한(RBAC): 역할(roles), 접근 규칙(access-rules), 서비스 계정, 액세스 키, 퍼미션 | " +
        "에셋(assets): 컴퓨트, 크레덴셜(docker-registry/NGC/S3/git/password/generic-secret), 데이터소스(config-map/host-path/NFS/PVC), 환경(environment), 레지스트리 | " +
        "정책(policies): 워크로드 타입별 리소스 제한/기본값 | " +
        "템플릿(templates): training/inference/workspace/distributed 재사용 템플릿 | " +
        "알림: Slack, 이메일 채널/구독 | " +
        "데이터볼륨(datavolumes), AI 애플리케이션 | " +
        "사용자, 감사 로그(audit), 테넌트 설정, 보안 설정, IDP. " +
        "Deprecated 엔드포인트는 기본적으로 숨겨지며, 대체 API를 안내합니다.",
      inputSchema: {
        query: z.string().describe("자연어 검색. 예: 'submit a training workload with GPU'"),
        include_deprecated: z.boolean().optional().default(false).describe("Deprecated 엔드포인트 포함 여부"),
      },
    },
    async (args) => {
      const result = handleSearchSpec(index, {
        query: args.query,
        include_deprecated: args.include_deprecated,
      });

      if (!result.ok) {
        return { content: [{ type: "text" as const, text: `Error: ${result.error}` }], isError: true };
      }

      return {
        content: [{ type: "text" as const, text: JSON.stringify(result.data, null, 2) }],
      };
    },
  );

  // Tool 2: call_runai_api
  server.registerTool(
    "call_runai_api",
    {
      title: "Call Run:AI API",
      description:
        "Run:AI REST API를 호출합니다. search_runai_api_spec으로 엔드포인트를 먼저 확인하세요. " +
        "Bearer 토큰 인증은 자동. DELETE 등 위험 작업은 confirm_destructive: true 필요.",
      inputSchema: {
        method: z.enum(["GET", "POST", "PUT", "DELETE", "PATCH"]).describe("HTTP method"),
        path: z.string().describe("API path, e.g. /api/v1/workloads/trainings"),
        payload: z.record(z.string(), z.unknown()).optional().describe("JSON request body"),
        queryParams: z.record(z.string(), z.string()).optional().describe("URL query parameters"),
        pathParams: z.record(z.string(), z.string()).optional().describe("Path template parameters ({var} substitution)"),
        confirm_destructive: z.boolean().optional().describe("Required for DELETE operations"),
      },
    },
    async (args) => {
      const qp = args.queryParams as Record<string, string> | undefined;
      const pp = args.pathParams as Record<string, string> | undefined;
      const result = await handleCallApi(index, httpClient, {
        method: args.method,
        path: args.path,
        payload: args.payload,
        queryParams: qp,
        pathParams: pp,
        confirm_destructive: args.confirm_destructive,
      });

      if (!result.ok) {
        return { content: [{ type: "text" as const, text: `Error: ${result.error}` }], isError: true };
      }

      return {
        content: [{ type: "text" as const, text: JSON.stringify(result.data, null, 2) }],
      };
    },
  );

  // Tool 3: resolve_runai_names
  server.registerTool(
    "resolve_runai_names",
    {
      title: "Resolve Run:AI Names",
      description:
        "Run:AI 엔티티 이름을 ID로 변환합니다. API는 ID를 요구하지만 사용자는 이름만 아는 경우가 대부분입니다. " +
        "지원: cluster, project, department, nodepool, workload, user, service-account, access-key. " +
        "여러 엔티티를 한번에 resolve 가능.",
      inputSchema: {
        resolve: z.array(z.object({
          type: z.enum([
            "cluster", "project", "department", "nodepool",
            "workload", "user", "service-account", "access-key",
          ]).describe("Entity type"),
          name: z.string().describe("Entity name to resolve"),
        })).describe("Array of entities to resolve"),
      },
    },
    async (args) => {
      const result = await handleResolveNames(httpClient, { resolve: args.resolve });

      if (!result.ok) {
        return { content: [{ type: "text" as const, text: `Error: ${result.error}` }], isError: true };
      }

      return {
        content: [{ type: "text" as const, text: JSON.stringify(result.data, null, 2) }],
      };
    },
  );

  // Tool 4: execute_runai_cli
  server.registerTool(
    "execute_runai_cli",
    {
      title: "Execute Run:AI CLI",
      description:
        "Run:AI CLI 전용 로컬 세션 작업 실행. API 대체 불가능한 작업만: " +
        "port-forward (로컬 포트 → 워크로드 pod 터널링), " +
        "exec (컨테이너 내 명령 실행: nvidia-smi, bash 등), " +
        "attach (실행 중 프로세스에 TTY 연결), " +
        "logs (로그 조회/스트리밍 --follow), " +
        "diagnostics (클러스터 진단). " +
        "워크로드 생성/삭제/조회 등은 search_runai_api_spec + call_runai_api를 사용하세요.",
      inputSchema: {
        command_args: z.array(z.string()).describe("runai CLI args (without 'runai' prefix)"),
        timeout_seconds: z.number().optional().default(30).describe("Timeout in seconds. Use 0 for port-forward."),
      },
    },
    async (args) => {
      const result = await handleExecuteCli(cliStatus, {
        command_args: args.command_args,
        timeout_seconds: args.timeout_seconds,
      });

      if (!result.ok) {
        return { content: [{ type: "text" as const, text: `Error: ${result.error}` }], isError: true };
      }

      const output = result.data;
      const text = [
        `Exit code: ${output.exitCode}`,
        output.stdout ? `stdout:\n${output.stdout}` : "",
        output.stderr ? `stderr:\n${output.stderr}` : "",
      ].filter(Boolean).join("\n\n");

      return {
        content: [{ type: "text" as const, text }],
      };
    },
  );

  return server;
}
