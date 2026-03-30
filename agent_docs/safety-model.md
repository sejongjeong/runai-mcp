# Safety Model

## riskLevel 분류 (src/registry/risk-classifier.ts)

```
read:            GET 메서드 전체
mutate:          POST (생성), PUT/PATCH (수정)
destructive:     DELETE 전체, **/suspend 경로
network-session: port-forward, attach, exec (CLI backend만)
admin:           /authorization/ + DELETE/POST, 클러스터 DELETE
```

## 실행 정책

| riskLevel | confirm 필요? | 동작 |
|-----------|-------------|------|
| read | 아니오 | 즉시 실행 |
| mutate | 아니오 | 즉시 실행 |
| destructive | 예 | confirm_destructive: true 없으면 경고 메시지 반환 |
| admin | 예 | 경고 + confirm_destructive: true 필요 |
| network-session | 아니오 | CLI로 라우팅 (로컬 전용) |

## deprecated 처리

- 검색 결과에서 기본 숨김
- replacementKey가 있으면 대체 오퍼레이션 안내
- include_deprecated: true일 때만 표시

## Output shaping (src/api/output-shaper.ts)

```
1. 배열 > 20개: 처음 10개 + { _meta: { truncated: true, showing: 10, total: N } }
2. 제거 필드: _links, _metadata, _embedded
3. 깊이 > 5단계: "..."로 축약
4. 생성/수정 성공 시 힌트: "리소스 생성됨. ID: {id}"
5. 빈 결과: "결과 없음" 명시
```

## 에러 반환 형식

```json
{ "error": true, "status": 404, "message": "Project not found", "hint": "Check project name with resolve_runai_names" }
```

## HTTP 클라이언트 (src/api/http-client.ts)

```
Base URL:      RUNAI_API_BASE_URL (기본: https://app.run.ai)
Auth:          RUNAI_API_TOKEN → Authorization: Bearer <token>
Content-Type:  application/json
Timeout:       30초
Retry:         429 → 지수 백오프 최대 3회, 5xx → 최대 2회
```
