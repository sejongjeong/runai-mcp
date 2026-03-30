# Run:AI MCP Server

## Why
NVIDIA Run:AI 인프라를 LLM 에이전트가 제어하는 MCP 서버.
426개 API를 개별 도구로 노출하면 토큰 폭발(~100K/턴)이므로, 4개 메타 도구 + 내부 Operation Registry로 동적 검색·실행한다.

## What
- `src/registry/` — OpenAPI 스펙 → OperationDescriptor[] 빌드, BM25 검색 인덱스
- `src/search/` — BM25 엔진, 동의어 확장, 쿼리 전처리
- `src/tools/` — 4개 MCP 도구 핸들러 (search, call, resolve, cli)
- `src/api/` — HTTP 클라이언트, 경로 치환, 응답 정리
- `src/cli/` — CLI 화이트리스트 검증, subprocess 실행
- `spec/saas-latest.yaml` — Run:AI OpenAPI 3.0.3 원본 스펙

상세 아키텍처: @agent_docs/architecture.md
도구 명세: @agent_docs/tool-specs.md
OpenAPI 스펙 정보: @agent_docs/openapi-analysis.md

## How

### Tech stack
- TypeScript (strict), Node.js, ES Modules
- `@modelcontextprotocol/sdk` for MCP
- `yaml` for OpenAPI parsing, `zod` for validation

### Commands
```bash
npm install                    # 의존성 설치
npm run build                  # tsc 컴파일
npm run dev                    # ts-node 개발 실행
npm test                       # jest 전체 테스트
npm test -- --testPathPattern=bm25  # 단일 테스트
```

### Coding conventions
- ES Modules (import/export), no CommonJS
- 함수형 스타일 우선, 클래스는 stateful 객체에만 사용
- 모든 함수에 명시적 return type
- 에러는 throw가 아닌 Result 패턴 (`{ ok: true, data } | { ok: false, error }`)
- 파일당 하나의 export default 금지, named export만 사용

### Testing
- Jest + ts-jest
- 단일 테스트 먼저 실행, 전체 suite는 변경 완료 후
- 테스트 파일: `tests/` 디렉토리에 소스 구조 미러링

### Git workflow
- 기능 단위 커밋, 커밋 메시지는 conventional commits (feat:, fix:, test:, docs:)
- 변경 완료 후 `npm run build && npm test` 통과 확인

## Progressive disclosure
모든 작업에 모든 문서를 읽지 마라. 현재 작업에 관련된 문서만 읽어라.

| 작업 | 읽을 문서 |
|------|----------|
| 아키텍처 이해 | `agent_docs/architecture.md` |
| 도구 구현 | `agent_docs/tool-specs.md` |
| OpenAPI 파서 구현 | `agent_docs/openapi-analysis.md` |
| 검색 엔진 구현 | `agent_docs/search-engine.md` |
| CLI 검증 구현 | `agent_docs/cli-routing.md` |
| 안전장치 구현 | `agent_docs/safety-model.md` |
| 구현 순서 확인 | `agent_docs/implementation-steps.md` |
| 테스트 작성 | `agent_docs/test-cases.md` |

## Critical rules
- 도구는 정확히 4개. 추가 금지.
- API 토큰은 절대 로그에 출력하지 마라.
- CLI 실행은 spawn 사용 (exec 아님). 쉘 해석을 거치지 않는다.
- $ref resolve 반드시 구현. 스펙에 components/schemas 참조 대량.
- DELETE 작업은 confirm_destructive 없이 실행하지 마라.
- deprecated 오퍼레이션은 검색 결과에서 기본 숨김.
