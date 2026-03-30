# CLI Routing & Validation

## API vs CLI 라우팅

### 황금률
API 기본. CLI는 다음 조건 만족 시에만:
1. API 대체 불가능한 CLI 독점 기능
2. 로컬 네트워크 바인딩 / kubeconfig / kubectl 의존
3. 실시간 세션 지향 (TCP 터널, 스트리밍)

### CLI 독점 명령

| 명령 | 이유 |
|------|------|
| port-forward | 로컬↔pod TCP 터널, API 대체 불가 |
| exec | kubectl exec 래핑, 컨테이너 내부 명령 실행 |
| attach | 실행 중 프로세스에 TTY 연결 |
| logs | 실시간 스트리밍 (--follow) |
| diagnostics | 클러스터 진단/트러블슈팅 |

### API 사용 (CLI 있어도)
training submit, workspace submit, project list, node list, cluster 관리 등 → 모두 API.
API가 구조화된 JSON, 에러 코드, 페이지네이션을 제공하므로 LLM 파싱에 유리.

## CLI 화이트리스트 (src/cli/validator.ts)

command_args[0] + [1] (+ [2]) 조합이 아래에 해당해야 실행 허용:

```
workload + port-forward|exec|attach|logs
training + port-forward|exec|logs
training + standard|mpi|pytorch|jax|tensorflow|xgboost + port-forward|exec|logs
workspace + port-forward|exec|logs
inference + port-forward|exec|logs
inference + standard|distributed + port-forward|exec|logs
diagnostics
version
whoami
```

## 쉘 인젝션 차단

command_args 배열의 모든 요소에서 검출 시 거부:
```
차단 문자: ; | & ` $ ( ) { } > < \n \r
차단 패턴: rm, sudo, chmod, chown, kill, eval, sh -c, bash -c
```

spawn은 쉘을 거치지 않으므로 기본 안전하지만 방어적 추가 검증.

## 바이너리 탐지 (src/cli/availability.ts)

서버 시작 시:
1. `RUNAI_CLI_PATH` 환경변수 확인
2. 없으면 `which runai` 실행
3. 찾으면 `runai version` 실행하여 버전 확인
4. 못 찾으면 CLI 도구 비활성화 (execute_runai_cli 호출 시 에러 반환)
