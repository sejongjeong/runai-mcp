# Architecture

## System overview

```
You (natural language)
  → Claude Code (LLM, reads tool descriptions)
    → MCP Server (stdio transport, 4 tools registered)
      → Operation Registry (426 ops parsed from OpenAPI, in memory)
      → BM25 Search Engine (keyword + synonym matching)
      → HTTP Client (→ Run:AI REST API, bearer auth)
      → CLI Runner (→ local runai binary, subprocess)
```

MCP 서버가 시작되면 `tools/list` 요청에 4개 도구의 name + description + inputSchema를 반환한다. 이 ~800 토큰이 Claude의 시스템 프롬프트에 매 턴 삽입된다. Claude는 description을 읽고 적절한 도구를 선택하여 JSON tool call을 생성한다.

## 핵심 설계 결정

### 왜 4개 도구인가
426개 도구 등록 시 ~100K 토큰/턴, 4개 등록 시 ~800 토큰/턴. 라운드트립 1회 추가로 99% 토큰 절감.

### API-first
API를 기본으로 사용. CLI는 port-forward, exec, attach, logs, diagnostics에만 사용. 이유: 이 명령들은 로컬 TCP 터널링 또는 kubectl 상태에 의존하여 REST API로 대체 불가.

### 적응형 스키마 반환
검색 결과 1~2개 → requestBody 스키마 포함 (즉시 실행 가능)
검색 결과 3개+ → summary만 반환 + 힌트 (토큰 절약)

### BM25 검색
수동 가중치 대신 BM25 사용. k1=1.5, b=0.75. IDF로 희귀 단어에 자동 높은 가중치. 50줄 미만으로 구현 가능.

### Server Instructions
Claude Code Tool Search 최적화. 서버 메타데이터에 Run:AI 도메인 키워드를 풍부하게 포함.

## OperationDescriptor 타입

```typescript
interface OperationDescriptor {
  key: string;                  // "workloads.create_training"
  operationId: string;          // OpenAPI operationId (426개 모두 존재)
  title: string;
  description: string;
  backend: 'api' | 'cli';
  method: string;               // GET | POST | PUT | DELETE | PATCH
  path: string;
  cliCommand?: string[];
  domain: string;               // workloads | clusters | authorization | ...
  tags: string[];
  pathParams: ParamDef[];
  queryParams: ParamDef[];
  requestBody?: {
    required: string[];
    properties: Record<string, any>;
    fullSchema: any;
  };
  riskLevel: 'read' | 'mutate' | 'destructive' | 'network-session' | 'admin';
  deprecated: boolean;
  replacementKey?: string;
  interactive: boolean;
  localOnly: boolean;
  searchTerms: string[];
}

interface ParamDef {
  name: string;
  in: 'path' | 'query' | 'header';
  required: boolean;
  type: string;
  description: string;
}
```

## 프로젝트 구조

```
runai-mcp-server/
├── CLAUDE.md                          ← 루트 지침 (~80줄)
├── agent_docs/                        ← Progressive disclosure 상세 문서
├── .claude/                           ← Claude Code 설정
├── package.json
├── tsconfig.json
├── .env.example
├── README.md
├── spec/
│   └── saas-latest.yaml               ← OpenAPI 원본
├── src/
│   ├── index.ts                        ← 엔트리포인트
│   ├── server.ts                       ← MCP 서버 + 4개 도구 등록
│   ├── registry/
│   │   ├── builder.ts                  ← OpenAPI → OperationDescriptor[]
│   │   ├── types.ts                    ← 타입 정의
│   │   ├── risk-classifier.ts          ← riskLevel 분류
│   │   ├── domain-classifier.ts        ← tag → domain
│   │   └── deprecation-map.ts          ← deprecated + replacement
│   ├── search/
│   │   ├── bm25.ts                     ← BM25 엔진
│   │   ├── synonyms.ts                 ← 동의어 사전
│   │   └── tokenizer.ts               ← 쿼리 전처리
│   ├── tools/
│   │   ├── search-spec.ts              ← Tool 1 핸들러
│   │   ├── call-api.ts                 ← Tool 2 핸들러
│   │   ├── resolve-names.ts            ← Tool 3 핸들러
│   │   └── execute-cli.ts              ← Tool 4 핸들러
│   ├── api/
│   │   ├── http-client.ts              ← HTTP (auth, retry)
│   │   ├── path-resolver.ts            ← pathParams → URL
│   │   └── output-shaper.ts            ← 응답 정리
│   ├── cli/
│   │   ├── runner.ts                   ← spawn 래퍼
│   │   ├── validator.ts                ← 화이트리스트
│   │   └── availability.ts             ← 바이너리 탐지
│   └── utils/
│       ├── config.ts                   ← 환경변수
│       ├── cache.ts                    ← resolve 캐시 (TTL 5분)
│       └── logger.ts
└── tests/                              ← 소스 구조 미러링
```
