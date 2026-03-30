# Search Engine

## BM25 알고리즘

```
score(q,d) = Σ IDF(qi) × (tf(qi,d) × (k1+1)) / (tf(qi,d) + k1 × (1 - b + b × |d|/avgdl))
k1 = 1.5, b = 0.75
```

### 구현 (src/search/bm25.ts)

```typescript
class BM25Index {
  private docs: { key: string; terms: string[] }[];
  private idf: Map<string, number>;      // IDF(term) = log((N - df + 0.5) / (df + 0.5) + 1)
  private avgdl: number;                  // 평균 문서 길이
  private k1 = 1.5;
  private b = 0.75;

  constructor(operations: OperationDescriptor[]) {
    // 각 operation의 searchTerms를 문서로 인덱싱
    // IDF 사전 구축
    // avgdl 계산
  }

  search(query: string, limit = 10): Array<{ key: string; score: number }> {
    // 1. query 토큰화
    // 2. 동의어 확장
    // 3. 각 문서에 대해 BM25 점수 계산
    // 4. 점수순 정렬
    // 5. 상위 limit개 반환
  }
}
```

### searchTerms 구성

각 OperationDescriptor의 searchTerms는 다음에서 추출:
- operationId 토큰 분리 (snake_case → ["create", "training"])
- summary 토큰
- description 토큰 (상위 20개)
- path segments (api, v1 제외)
- tag names

## 동의어 사전 (src/search/synonyms.ts)

```typescript
const SYNONYMS: Record<string, string[]> = {
  "job":      ["workload"],
  "submit":   ["create"],
  "remove":   ["delete"],
  "stop":     ["suspend"],
  "start":    ["resume"],
  "show":     ["get", "list"],
  "edit":     ["update", "patch"],
  "gpu":      ["compute", "resource"],
  "cred":     ["credential", "credentials"],
  "env":      ["environment"],
  "ns":       ["namespace", "project"],
  "dept":     ["department"],
  "perms":    ["permissions", "access-rules"],
  "sa":       ["service-account"],
  "role":     ["roles", "rbac"],
  "quota":    ["resources", "allocation"],
};
// 양방향 매핑: "workload" 검색 시 "job" 키워드 문서도 매칭
```

## 쿼리 전처리 (src/search/tokenizer.ts)

1. 소문자 변환
2. 하이픈/언더스코어/공백으로 분리
3. 불용어 제거: a, an, the, to, for, how, do, i, in, of, is, it, my, all, and, or, with
4. 동의어 확장: 각 토큰에 대해 SYNONYMS 사전 조회, 확장된 토큰 추가
5. 중복 제거
