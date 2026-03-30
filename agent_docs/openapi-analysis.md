# OpenAPI Spec Analysis

## 기본 정보
- OpenAPI: 3.0.3
- Server: https://app.run.ai
- Auth: bearerAuth (HTTP Bearer JWT, 전역 적용)
- Paths: 267, Operations: 426 (모두 operationId 보유), Tags: 64

## 태그별 오퍼레이션 수 (상위)
Workload templates(26), Credentials(26), Policy(25), Departments(15), Projects(15), NodePools(15), Clusters(11), Slack(10), Roles(9), Users(8), Access Keys(7), Access rules(7), Nodes(6), Trainings(5), Workspaces(5), Inferences(6), Distributed(5), AI Applications(5)

## 도메인 분류 (64 태그 → 12 도메인)

```
workloads:      Trainings, Workspaces, Inferences, Distributed, Distributed Inferences,
                NVIDIA NIM, Workloads-API, Workloads V2, Workloads batch, Pods, Events, Revisions
clusters:       Clusters, Storage Classes
nodes:          Nodes, NodePools
organization:   Projects, Departments, Org unit, Reports
authorization:  Roles, Access rules, Permissions, Service Accounts, Access Keys,
                Applications, User Applications, Me
assets:         Compute, Credentials, Datasources, ConfigMap, Git, HostPath, NFS, PVC, S3,
                Secret, Environment, Registry, Template
policies:       Policy
templates:      Workload templates, Workload properties
notifications:  NotificationChannels, Subscriptions, Notification State, Notification Types, Email, Slack
datavolumes:    Datavolumes-API
users:          Users, Tokens, Idps, Logo, Tenant
settings:       Settings, Storage Class Configuration, AuditLogs
```

## 주요 경로 패턴

```
/api/v1/workloads/trainings                    POST: create, GET: list
/api/v1/workloads/trainings/{workloadId}       GET: detail, DELETE: remove
/api/v1/workloads/trainings/{workloadId}/suspend   POST
/api/v1/workloads/trainings/{workloadId}/resume    POST
/api/v1/workloads/{workloadId}/events          GET
/api/v1/workloads/{workloadId}/pods            GET
/api/v1/workloads/{workloadId}/metrics         GET
/api/v2/workloads                              v2 API
/api/v2/workloads/nim-services                 NIM

/api/v1/clusters                               GET, POST
/api/v1/clusters/{clusterUuid}                 GET, DELETE, PUT
/api/v1/clusters/{clusterUuid}/metrics         GET

/api/v1/org-unit/projects                      GET, POST (filterBy, search, sortBy 지원)
/api/v1/org-unit/departments                   GET, POST (filterBy, search, sortBy 지원)

/api/v1/authorization/roles                    GET, POST
/api/v1/authorization/access-rules             GET, POST
/api/v1/service-accounts                       GET, POST

/api/v1/asset/credentials/*                    5가지: access-key, docker-registry, password, generic-secret, ngc-api-key
/api/v1/asset/datasource/*                     7가지: config-map, git, host-path, nfs, pvc, s3, secrets

/api/v2/policy/*                               trainings, inferences, workspaces, distributed, nim-services
/api/v1/token                                  POST (client_credentials grant)
```

## $ref 해결 필수

스펙은 `components/schemas`와 `components/parameters`에 대량의 $ref를 사용한다. 파서에서 반드시 resolve해야 requestBody 스키마를 올바르게 추출할 수 있다.

## filterBy 지원 엔드포인트

projects, departments, nodepools, workloads, users는 `filterBy=name=={value}` 쿼리 파라미터를 지원한다. resolve_names에서 활용하여 전체 목록 대신 서버 사이드 필터링 사용.

clusters, service-accounts, access-keys는 filterBy 미지원. 전체 목록 fetch 후 클라이언트 매칭.
