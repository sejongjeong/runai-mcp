# Tool Specifications

정확히 4개 도구를 구현한다.

## Tool 1: search_runai_api_spec

### Description (이 텍스트가 매 턴 LLM에 전달됨 — 풍부해야 함)

```
NVIDIA Run:AI OpenAPI 스펙을 검색하여 특정 작업에 필요한 API 엔드포인트, HTTP 메서드, 요청 스키마를 찾습니다.
Run:AI의 모든 API를 커버합니다:
- 워크로드(workloads): training, inference, workspace, distributed(MPI/PyTorch/JAX/TensorFlow/XGBoost) 생성/조회/삭제/중지(suspend)/재개(resume), pod 목록, 이벤트, 메트릭
- 클러스터(clusters): 생성/조회/삭제, GPU 메트릭, 설치 정보, 스토리지 클래스
- 노드(nodes)/노드풀(node-pools): GPU/CPU 리소스 현황, 텔레메트리, 메트릭
- 조직: 프로젝트(projects), 부서(departments), 리소스 할당(quota), 우선순위, 리포트
- 인증/권한(RBAC): 역할(roles), 접근 규칙(access-rules), 서비스 계정, 액세스 키, 퍼미션
- 에셋(assets): 컴퓨트, 크레덴셜(docker-registry/NGC/S3/git/password/generic-secret), 데이터소스(config-map/host-path/NFS/PVC), 환경(environment), 레지스트리
- 정책(policies): 워크로드 타입별 리소스 제한/기본값
- 템플릿(templates): training/inference/workspace/distributed 재사용 템플릿
- 알림: Slack, 이메일 채널/구독
- 데이터볼륨(datavolumes), AI 애플리케이션
- 사용자, 감사 로그(audit), 테넌트 설정, 보안 설정, IDP
Deprecated 엔드포인트는 기본적으로 숨겨지며, 대체 API를 안내합니다.
```

### Parameters
- `query` (string, required): 자연어 검색. 예: "submit a training workload with GPU"
- `include_deprecated` (boolean, optional, default false)

### 동작
1. query → 토큰화 → 동의어 확장 → BM25 검색
2. deprecated 필터
3. 적응형 반환: 결과 1~2개면 스키마 포함, 3개+면 summary만

### 반환 형식 (1~2개)
```json
{
  "results": [{
    "operationId": "create_training",
    "method": "POST",
    "path": "/api/v1/workloads/trainings",
    "summary": "Create a new training workload",
    "requestBody": { "required": ["projectId", "clusterUuid", "name", "spec"], "properties": { ... } },
    "pathParams": [],
    "queryParams": []
  }],
  "total": 1
}
```

### 반환 형식 (3개+)
```json
{
  "results": [{ "operationId": "...", "method": "...", "path": "...", "summary": "..." }, ...],
  "total": 5,
  "hint": "여러 결과가 있습니다. 더 구체적인 query로 다시 검색하세요."
}
```

---

## Tool 2: call_runai_api

### Description
```
Run:AI REST API를 호출합니다. search_runai_api_spec으로 엔드포인트를 먼저 확인하세요. Bearer 토큰 인증은 자동. DELETE 등 위험 작업은 confirm_destructive: true 필요.
```

### Parameters
- `method` (string, required): GET/POST/PUT/DELETE/PATCH
- `path` (string, required): API 경로
- `payload` (object, optional): JSON body
- `queryParams` (object, optional): URL 쿼리 파라미터
- `pathParams` (object, optional): 경로 파라미터 ({변수} 치환)
- `confirm_destructive` (boolean, optional): 위험 작업 확인

### 실행 정책
- riskLevel read/mutate → 즉시 실행
- riskLevel destructive/admin → confirm_destructive: true일 때만, 아니면 경고 반환

---

## Tool 3: resolve_runai_names

### Description
```
Run:AI 엔티티 이름을 ID로 변환합니다. API는 ID를 요구하지만 사용자는 이름만 아는 경우가 대부분입니다. 지원: cluster, project, department, nodepool, workload, user, service-account, access-key. 여러 엔티티를 한번에 resolve 가능.
```

### Parameters
- `resolve` (array, required): `[{ type: "project", name: "my-project" }, ...]`

### 동작
- filterBy 지원하는 엔티티 (project, department, nodepool, workload, user): `GET {path}?filterBy=name=={name}&limit=1`
- filterBy 미지원 (cluster, service-account, access-key): 전체 목록 후 클라이언트 매칭
- 캐시: TTL 5분
- 매칭 실패: Levenshtein distance로 유사 이름 3개 제안

### Resolve 엔드포인트 매핑
```typescript
const RESOLVE_ENDPOINTS = {
  cluster:          { path: "/api/v1/clusters",             nameField: "name",  idField: "uuid", filterSupport: false },
  project:          { path: "/api/v1/org-unit/projects",    nameField: "name",  idField: "id",   filterSupport: true  },
  department:       { path: "/api/v1/org-unit/departments", nameField: "name",  idField: "id",   filterSupport: true  },
  nodepool:         { path: "/api/v1/node-pools",           nameField: "name",  idField: "id",   filterSupport: true  },
  workload:         { path: "/api/v1/workloads",            nameField: "name",  idField: "id",   filterSupport: true  },
  user:             { path: "/api/v1/users",                nameField: "email", idField: "id",   filterSupport: true  },
  "service-account":{ path: "/api/v1/service-accounts",     nameField: "name",  idField: "id",   filterSupport: false },
  "access-key":     { path: "/api/v1/access-keys",          nameField: "name",  idField: "id",   filterSupport: false },
};
```

---

## Tool 4: execute_runai_cli

### Description
```
Run:AI CLI 전용 로컬 세션 작업 실행. API 대체 불가능한 작업만:
- port-forward: 로컬 포트 → 워크로드 pod 터널링
- exec: 컨테이너 내 명령 실행 (nvidia-smi, bash 등)
- attach: 실행 중 프로세스에 TTY 연결
- logs: 로그 조회/스트리밍 (--follow)
- diagnostics: 클러스터 진단
워크로드 생성/삭제/조회 등은 search_runai_api_spec + call_runai_api를 사용하세요.
```

### Parameters
- `command_args` (string[], required): runai CLI 인자 (runai 제외)
- `timeout_seconds` (number, optional, default 30): port-forward는 0 권장

---

## Server Instructions

```typescript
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
```
