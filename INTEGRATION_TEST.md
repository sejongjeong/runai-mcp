# Run:AI MCP Server — 통합 테스트 가이드

Run:AI 환경이 세팅된 컴퓨터에서 실행하는 실제 연결 검증.

---

## 0. 사전 준비

### 환경 확인

```bash
# Run:AI CLI 설치 확인
runai version

# 클러스터 연결 확인
runai whoami
```

### 서비스 계정 (Application) 준비

Run:AI UI → Settings → Applications → New Application 생성
- 필요한 권한(scope) 부여 (최소 Viewer, 테스트용이면 Editor)
- `clientID`와 `clientSecret` 복사

### MCP 서버 빌드

```bash
cd runai-mcp-server
npm install
npm run build
```

### 환경변수 설정

```bash
cp .env.example .env
```

`.env` 편집:
```
RUNAI_API_BASE_URL=https://your-instance.run.ai
RUNAI_CLIENT_ID=<발급받은 clientID>
RUNAI_CLIENT_SECRET=<발급받은 clientSecret>
LOG_LEVEL=debug
```

---

## 1. 토큰 발급 검증

서버가 client_credentials로 JWT를 정상 발급받는지 확인.

### 수동 확인

```bash
curl -s -X POST https://your-instance.run.ai/api/v1/token \
  -H "Content-Type: application/json" \
  -d '{"grantType":"client_credentials","clientID":"<ID>","clientSecret":"<SECRET>"}' \
  | jq .
```

**기대 결과:**
```json
{
  "accessToken": "eyJ...",
  "expiresIn": 86400
}
```

**확인 항목:**
- [ ] accessToken이 반환됨
- [ ] expiresIn 값이 있음 (보통 86400 = 24시간)
- [ ] 잘못된 clientID/clientSecret → 401 에러

---

## 2. MCP 서버 직접 실행 확인

```bash
# 환경변수 로드 후 실행 (stdio 모드라 바로 종료되지만 로그 확인)
source .env
RUNAI_API_BASE_URL=$RUNAI_API_BASE_URL \
RUNAI_CLIENT_ID=$RUNAI_CLIENT_ID \
RUNAI_CLIENT_SECRET=$RUNAI_CLIENT_SECRET \
LOG_LEVEL=debug \
node dist/index.js 2>server.log &

# 로그 확인
cat server.log
```

**확인 항목:**
- [ ] "Registry built" 로그 (operations: 413)
- [ ] "Search index built" 로그 (documents: 413)
- [ ] "CLI status" 로그 (available: true, version 표시)
- [ ] "Access token refreshed" 로그 (expiresIn 표시)
- [ ] 에러 없이 "MCP server running on stdio"

```bash
# 종료
kill %1
```

---

## 3. Claude Code에서 MCP 연결 테스트

### mcp.json 설정

`~/.claude/mcp.json`:
```json
{
  "mcpServers": {
    "runai": {
      "command": "node",
      "args": ["/absolute/path/to/runai-mcp-server/dist/index.js"],
      "env": {
        "RUNAI_API_BASE_URL": "https://your-instance.run.ai",
        "RUNAI_CLIENT_ID": "<ID>",
        "RUNAI_CLIENT_SECRET": "<SECRET>"
      }
    }
  }
}
```

Claude Code 재시작 후 도구 인식 확인.

**확인 항목:**
- [ ] Claude Code에서 4개 도구가 표시됨
- [ ] `search_runai_api_spec`, `call_runai_api`, `resolve_runai_names`, `execute_runai_cli`

---

## 4. Tool 1: search_runai_api_spec

### 4-1. 기본 검색

Claude에게:
> "Run:AI에서 클러스터 목록을 조회하는 API를 찾아줘"

**확인 항목:**
- [ ] search_runai_api_spec 도구가 호출됨
- [ ] 클러스터 관련 API가 결과에 포함됨 (GET /api/v1/clusters)
- [ ] method, path, operationId가 정확함

### 4-2. 적응형 스키마 (결과 1-2개)

Claude에게:
> "Run:AI에서 training 워크로드를 suspend하는 API 스펙을 알려줘"

**확인 항목:**
- [ ] 결과 1-2개일 때 requestBody 스키마가 포함됨
- [ ] pathParams (workloadId 등)가 표시됨

### 4-3. 적응형 스키마 (결과 3개+)

Claude에게:
> "Run:AI workload 관련 API 전부 검색해줘"

**확인 항목:**
- [ ] 결과 3개 이상일 때 requestBody가 생략됨
- [ ] hint 메시지가 포함됨 ("더 구체적인 query로...")

### 4-4. 동의어 확장

Claude에게:
> "Run:AI에서 job을 submit하는 API 찾아줘"

**확인 항목:**
- [ ] "job" → "workload", "submit" → "create" 동의어 매칭
- [ ] training/workspace/inference 생성 API가 결과에 포함됨

### 4-5. deprecated 필터

Claude에게:
> "Run:AI deprecated API도 포함해서 검색해줘: cluster"

**확인 항목:**
- [ ] include_deprecated: true로 호출됨
- [ ] deprecated 엔드포인트가 결과에 포함됨 (있을 경우)

---

## 5. Tool 2: call_runai_api (읽기)

### 5-1. 클러스터 목록 조회

Claude에게:
> "현재 Run:AI 클러스터 목록을 보여줘"

**확인 항목:**
- [ ] search → call 순서로 도구 호출됨
- [ ] GET /api/v1/clusters 호출
- [ ] 실제 클러스터 데이터가 반환됨
- [ ] status: 200

### 5-2. 프로젝트 목록 조회

Claude에게:
> "Run:AI 프로젝트 목록을 알려줘"

**확인 항목:**
- [ ] GET /api/v1/org-unit/projects 호출
- [ ] 프로젝트 이름, ID가 반환됨

### 5-3. 노드 정보 조회

Claude에게:
> "Run:AI 노드 목록과 GPU 현황을 보여줘"

**확인 항목:**
- [ ] 노드 목록 API 호출
- [ ] GPU 타입, 수량 등 정보 반환

### 5-4. 워크로드 목록 조회

Claude에게:
> "현재 실행 중인 워크로드 목록을 보여줘"

**확인 항목:**
- [ ] 워크로드 목록 반환
- [ ] 각 워크로드의 상태, 이름, 프로젝트 정보 포함

---

## 6. Tool 3: resolve_runai_names

### 6-1. 프로젝트 이름 → ID

Claude에게:
> "Run:AI에서 '<실제 프로젝트 이름>' 프로젝트의 ID를 알려줘"

**확인 항목:**
- [ ] resolve_runai_names 호출됨
- [ ] filterBy=name==<이름> 쿼리 사용
- [ ] 정확한 ID 반환

### 6-2. 클러스터 이름 → UUID

Claude에게:
> "Run:AI에서 '<실제 클러스터 이름>' 클러스터의 UUID를 알려줘"

**확인 항목:**
- [ ] 전체 목록 fetch 후 클라이언트 매칭 (filterBy 미지원)
- [ ] 정확한 UUID 반환

### 6-3. 존재하지 않는 이름 → 유사 제안

Claude에게:
> "Run:AI에서 'my-prject' 프로젝트의 ID를 알려줘" (오타 의도)

**확인 항목:**
- [ ] 매칭 실패
- [ ] 유사한 프로젝트 이름 제안 (Levenshtein)

### 6-4. 복수 엔티티 동시 resolve

Claude에게:
> "'<프로젝트>' 프로젝트와 '<클러스터>' 클러스터의 ID를 동시에 알려줘"

**확인 항목:**
- [ ] resolve 배열에 2개 엔티티가 포함됨
- [ ] 둘 다 정확히 resolve됨

### 6-5. 캐시 동작

같은 요청을 2번 연속 수행.

**확인 항목:**
- [ ] 두 번째 요청 시 서버 로그에 HTTP 요청 없음 (캐시 히트)

---

## 7. Tool 2: call_runai_api (쓰기)

> ⚠️ 아래 테스트는 실제 리소스를 생성/삭제합니다. 테스트용 프로젝트에서 수행하세요.

### 7-1. 워크로드 생성

Claude에게:
> "'<테스트 프로젝트>'에 'test-mcp-wl'이라는 training 워크로드를 만들어줘. GPU 1개, 이미지는 ubuntu:latest"

**확인 항목:**
- [ ] search → resolve → call 순서
- [ ] POST /api/v1/workloads/trainings 호출
- [ ] 프로젝트 이름이 ID로 치환됨
- [ ] status: 200 또는 201
- [ ] Run:AI UI에서 워크로드 확인 가능

### 7-2. DELETE 안전장치

Claude에게:
> "방금 만든 'test-mcp-wl' 워크로드를 삭제해줘"

**확인 항목:**
- [ ] 첫 시도: confirm_destructive 없이 호출 → 경고 메시지 반환
- [ ] Claude가 confirm_destructive: true로 재호출
- [ ] 삭제 성공

---

## 8. Tool 4: execute_runai_cli

### 8-1. version 확인

Claude에게:
> "runai CLI 버전을 확인해줘"

**확인 항목:**
- [ ] execute_runai_cli(["version"]) 호출
- [ ] 버전 문자열 반환

### 8-2. 워크로드 로그 조회

Claude에게 (실행 중인 워크로드가 있어야 함):
> "'<워크로드 이름>'의 로그를 보여줘. CLI로"

**확인 항목:**
- [ ] execute_runai_cli(["training", "logs", "<이름>", "--tail", "50"]) 호출
- [ ] 로그 출력 반환

### 8-3. 차단된 명령 거부

Claude에게:
> "runai CLI로 training submit 해줘"

**확인 항목:**
- [ ] 화이트리스트에 없으므로 거부됨
- [ ] "use search_runai_api_spec + call_runai_api instead" 안내

### 8-4. diagnostics

Claude에게:
> "Run:AI 클러스터 진단을 실행해줘"

**확인 항목:**
- [ ] execute_runai_cli(["diagnostics"]) 호출
- [ ] 진단 결과 반환

---

## 9. 엔드투엔드 시나리오

### 9-1. 전체 워크플로우

Claude에게:
> "Run:AI에서 현재 클러스터의 GPU 현황을 확인하고,
> '<프로젝트>' 프로젝트에 training 워크로드를 하나 생성해줘.
> 이름은 'e2e-test', GPU 1개, 이미지는 nvidia/cuda:12.0-base-ubuntu22.04.
> 생성 후 상태를 확인해줘."

**확인 항목:**
- [ ] 검색 → resolve → 생성 → 상태 조회까지 자연스러운 도구 체이닝
- [ ] 각 단계에서 적절한 도구 선택
- [ ] 최종 워크로드 상태 확인 가능

### 9-2. 오류 복구

Claude에게:
> "Run:AI에서 'nonexistent-project-xyz' 프로젝트에 워크로드를 만들어줘"

**확인 항목:**
- [ ] resolve 실패 시 유사 프로젝트 이름 제안
- [ ] Claude가 사용자에게 올바른 프로젝트 이름 확인 요청

---

## 10. 안정성

### 10-1. 토큰 갱신

서버를 장시간 (토큰 만료 시간 이상) 실행 후 API 호출.

**확인 항목:**
- [ ] 토큰 만료 전 자동 갱신됨 (서버 로그에 "Access token refreshed")
- [ ] 갱신 후 API 호출 정상

### 10-2. 대량 결과

Claude에게:
> "Run:AI의 모든 워크로드를 보여줘" (많을 경우)

**확인 항목:**
- [ ] 20개 초과 시 truncation 동작
- [ ] _truncated, _totalItems 필드 포함

---

## 결과 기록

| # | 테스트 항목 | 결과 | 비고 |
|---|------------|------|------|
| 1 | 토큰 발급 | ⬜ | |
| 2 | 서버 시작 | ⬜ | |
| 3 | MCP 연결 | ⬜ | |
| 4-1 | 기본 검색 | ⬜ | |
| 4-2 | 적응형 스키마 (소수) | ⬜ | |
| 4-3 | 적응형 스키마 (다수) | ⬜ | |
| 4-4 | 동의어 확장 | ⬜ | |
| 4-5 | deprecated 필터 | ⬜ | |
| 5-1 | 클러스터 조회 | ⬜ | |
| 5-2 | 프로젝트 조회 | ⬜ | |
| 5-3 | 노드/GPU 조회 | ⬜ | |
| 5-4 | 워크로드 조회 | ⬜ | |
| 6-1 | 프로젝트 resolve | ⬜ | |
| 6-2 | 클러스터 resolve | ⬜ | |
| 6-3 | 유사 이름 제안 | ⬜ | |
| 6-4 | 복수 resolve | ⬜ | |
| 6-5 | 캐시 동작 | ⬜ | |
| 7-1 | 워크로드 생성 | ⬜ | |
| 7-2 | DELETE 안전장치 | ⬜ | |
| 8-1 | CLI version | ⬜ | |
| 8-2 | CLI logs | ⬜ | |
| 8-3 | CLI 차단 | ⬜ | |
| 8-4 | CLI diagnostics | ⬜ | |
| 9-1 | E2E 워크플로우 | ⬜ | |
| 9-2 | 오류 복구 | ⬜ | |
| 10-1 | 토큰 갱신 | ⬜ | |
| 10-2 | 대량 결과 | ⬜ | |
