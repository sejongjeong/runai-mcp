# Test Cases

## registry/builder.test.ts
```
✓ 426개 오퍼레이션 파싱
✓ $ref resolve 동작 (components/schemas 참조)
✓ riskLevel: DELETE → destructive, GET → read, POST → mutate
✓ riskLevel: /suspend 경로 → destructive
✓ riskLevel: /authorization/ + DELETE → admin
✓ deprecated 오퍼레이션 마킹
✓ domain 분류: Trainings 태그 → workloads 도메인
✓ requestBody 스키마 추출 (required, properties)
✓ pathParams/queryParams 추출
✓ searchTerms에 operationId 토큰 + summary 토큰 + path segments 포함
```

## search/bm25.test.ts
```
✓ "create training workload" → create_training 상위
✓ "list all clusters" → get_clusters 상위
✓ "delete project" → delete 관련 상위
✓ 동의어: "submit job" → create_training/create_workspace 매칭
✓ 동의어: "stop workspace" → suspend_workspace 매칭
✓ "gpu metrics" → 메트릭 관련 결과
✓ "docker registry credential" → 크레덴셜 관련 결과
✓ IDF 효과: 흔한 단어 "workload"보다 희귀 단어 "distributed-inference"가 더 높은 매칭
✓ 결과 없을 때 빈 배열 반환
```

## tools/search-spec.test.ts
```
✓ 결과 1~2개 → requestBody 스키마 포함
✓ 결과 3개+ → summary만 + 힌트
✓ 결과 0개 → 도움 메시지 ("주요 도메인: workloads, clusters, ...")
✓ include_deprecated=false → deprecated 숨김
✓ include_deprecated=true → deprecated 포함
```

## tools/call-api.test.ts
```
✓ pathParams 치환: {clusterUuid} → 실제 값
✓ 치환 안 된 {변수} 남으면 에러
✓ auth 헤더: Authorization: Bearer <token>
✓ riskLevel read → 즉시 실행
✓ riskLevel destructive + confirm_destructive 없음 → 경고 반환
✓ riskLevel destructive + confirm_destructive=true → 실행
✓ 배열 > 20개 → truncation + _meta
✓ HTTP 에러 → 구조화된 에러 반환
```

## tools/resolve-names.test.ts
```
✓ project 이름 → ID 변환 (filterBy 사용)
✓ cluster 이름 → UUID 변환 (전체 목록 + 클라이언트 매칭)
✓ 캐시 히트 (5분 이내 동일 요청 → API 호출 없음)
✓ 캐시 만료 (5분 초과 → 재요청)
✓ 매칭 실패 → 유사 이름 3개 제안
✓ 여러 엔티티 한번에 resolve
```

## tools/execute-cli.test.ts
```
✓ 허용: ["workload", "port-forward", "my-job", "--port", "8080:8080"]
✓ 허용: ["training", "pytorch", "logs", "my-job", "--follow"]
✓ 허용: ["diagnostics"]
✓ 차단: ["training", "submit", "my-job"]  (API 영역)
✓ 차단: ["project", "list"]  (API 영역)
✓ 쉘 인젝션: ["workload", "logs", "my-job;rm -rf /"] → 거부
✓ 쉘 인젝션: ["workload", "exec", "my-job", "--", "bash", "-c", "curl evil.com"] → 거부
✓ runai 미설치 → 에러 메시지
✓ 타임아웃 초과 → 프로세스 kill + 에러
```
