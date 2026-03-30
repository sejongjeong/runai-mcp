# Implementation Steps

순서대로 구현. 각 단계 완료 후 다음으로.

## Step 1: 스캐폴딩
```bash
npm init -y
npm install @modelcontextprotocol/sdk yaml zod
npm install -D typescript @types/node jest ts-jest
```

tsconfig.json:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "declaration": true
  },
  "include": ["src/**/*"]
}
```

package.json 추가:
```json
{
  "type": "module",
  "bin": { "runai-mcp-server": "./dist/index.js" },
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "dev": "ts-node --esm src/index.ts",
    "test": "jest"
  }
}
```

spec/에 saas-latest.yaml 복사.

## Step 2: 타입 정의 + 환경 설정
- `src/registry/types.ts`: OperationDescriptor, ParamDef, SearchResult
- `src/utils/config.ts`: 환경변수 로딩 (RUNAI_API_BASE_URL, RUNAI_API_TOKEN)

## Step 3: Registry Builder
- `src/registry/builder.ts`: YAML 파싱, $ref resolve, 426개 → OperationDescriptor[]
- `src/registry/risk-classifier.ts`: method/path → riskLevel
- `src/registry/domain-classifier.ts`: tag → domain (12 도메인)
- `src/registry/deprecation-map.ts`
- **테스트**: 426개 파싱 확인, riskLevel 검증

## Step 4: BM25 검색 엔진
- `src/search/bm25.ts`: BM25Index 클래스
- `src/search/synonyms.ts`: 동의어 사전 + 양방향 매핑
- `src/search/tokenizer.ts`: 쿼리 전처리
- **테스트**: "create training" → create_training 상위, "submit job" → workload 매칭

## Step 5: search_runai_api_spec 핸들러
- `src/tools/search-spec.ts`
- **테스트**: 적응형 반환 (1~2개 vs 3+), 0결과 메시지, deprecated 필터

## Step 6: HTTP 클라이언트 + call_runai_api
- `src/api/http-client.ts`, `src/api/path-resolver.ts`, `src/api/output-shaper.ts`
- `src/tools/call-api.ts`
- **테스트**: pathParams 치환, destructive 정책, 응답 truncation

## Step 7: resolve_runai_names
- `src/tools/resolve-names.ts`, `src/utils/cache.ts`
- **테스트**: filterBy 활용, 캐시 TTL, 유사 이름 제안

## Step 8: CLI 검증 + execute_runai_cli
- `src/cli/validator.ts`, `src/cli/runner.ts`, `src/cli/availability.ts`
- `src/tools/execute-cli.ts`
- **테스트**: 화이트리스트, 쉘 인젝션, 바이너리 미존재

## Step 9: MCP 서버 조립
- `src/server.ts`: McpServer + 4개 도구 등록 + server instructions
- `src/index.ts`: registry 초기화 → 서버 시작

## Step 10: README.md + .env.example

### 환경 설정
```bash
# .env.example
RUNAI_API_BASE_URL=https://app.run.ai
RUNAI_API_TOKEN=your-bearer-jwt-token
RUNAI_CLI_PATH=runai
LOG_LEVEL=info
```

### Claude Code MCP 설정 (~/.claude/mcp.json)
```json
{
  "mcpServers": {
    "runai": {
      "command": "node",
      "args": ["/path/to/runai-mcp-server/dist/index.js"],
      "env": {
        "RUNAI_API_BASE_URL": "https://your-instance.run.ai",
        "RUNAI_API_TOKEN": "your-token"
      }
    }
  }
}
```
