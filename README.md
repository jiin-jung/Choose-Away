# Choose Away: 선택의 표류기

**Choose Away 기획안 v0.2**의 첫 플레이테스트 빌드입니다. 비행기 출발 두 시간 전, 60초 동안 집을 돌아다니며 물건을 챙깁니다. 이후 1인칭으로 섬을 탐험하고, 첫날 밤을 넘겨 수색기에 구조될 수 있습니다.

## 플레이

WebGL을 지원하는 데스크톱 브라우저와 Node.js 22.18 이상을 사용합니다.

```bash
cd client
npm ci
npm run dev
```

브라우저에서 `http://localhost:5173`을 엽니다. 섬 탐험과 결말 저장은 브라우저에서 실행됩니다.

| 조작 | 키 |
|---|---|
| 이동 / 달리기 | WASD / Shift |
| 둘러보기 | 마우스 또는 방향키. Esc 메뉴에서 마우스 잠금을 선택할 수 있습니다. |
| 장소 상호작용 | E (집에서는 클릭도 가능) |
| 집에서 마지막 물건 다시 두기 | Q |
| 인벤토리 / 야전 기록 | B / J |
| 만든 몽둥이 들기 / 넣기 | 1 |
| 맨손으로 치기 | 클릭 또는 F |
| 일시정지 | Esc |

1. 60초 동안 집에서 물건을 찾아 바라본 뒤 E나 클릭으로 최대 6개를 캐리어에 담습니다. 거실 TV를 살펴보면 섬의 힌트를 볼 수 있습니다. 현관을 바라보고 E를 눌러 먼저 출발하거나, 택시가 도착하면 자동으로 출발합니다.
2. 해변에서 북서쪽 야자수 숲과 북쪽 개울을 찾아 물을 확보합니다.
3. 맨손으로 시작합니다. 맨손으로 나무를 두 번 치면 마른 가지가 떨어져 목재를 얻습니다. 서쪽 해안에서 유목을 주울 수도 있습니다. 목재 2개를 쓰면 인벤토리에서 몽둥이를 만들 수 있습니다. 넓은 백사장에 SOS를 만들고, 모닥불과 젖은 야자 잎을 준비합니다.
4. 수색기가 지나갈 때 백사장에서 신호 4점을 모읍니다. SOS와 흰 연기로 각각 2점을 얻습니다. 챙겨 온 손거울은 맑을 때, 휴대폰은 수색 시간에 흰 연기를 대신할 수 있습니다.

한국 날짜가 같으면 TV 힌트, 수색 시각, 날씨와 SOS에 필요한 목재 수가 같습니다. 하루는 실제 10분이고 수색은 2일차부터 시작됩니다. 결말 발견 기록은 현재 브라우저에 저장됩니다. 기록 시간에는 실제로 가방을 싼 시간과 섬에서 진행한 게임 틱이 포함됩니다.

```bash
npm test
npm run build
```

이번 빌드의 탈출 루트는 수색기 구조입니다. 뗏목·무전 탈출, 서버 순위표, 리플레이는 이후 단계입니다.

## 아키텍처 개요

- **`client/`**: Vite + TypeScript + Three.js
  - `src/engine/`: 1인칭 렌더링 및 동작 단위 입력 추상화 (`InputAction`)
  - `src/simulation/`: 서버 역할 분리용 결정론적 게임 틱/상태 시뮬레이션 경계
  - `src/storage/`: 저장소 추상화 (`StorageAdapter` — 브라우저 ↔ 추후 Steam/Electron 교체)
  - `src/api/`: Spring Boot 백엔드 연동 클라이언트
- **`server/`**: Java 21 + Spring Boot 4.1.3 (Gradle Kotlin DSL)
  - `domain/island/`: 오늘의 섬 시드 및 스케줄(날씨/밀물/수색기)
  - `domain/run/`: 플레이 세션, 이벤트 로그 검증 및 리플레이
  - `domain/leaderboard/`: 탈출 루트별 시즌 순위표
  - `domain/codex/`: 생존 노트 및 엔딩 도감 저장

## 기술 스택 및 선택 이유

### Java 21 (LTS)
- 장기 지원(LTS) 버전이자 `record`, sealed interface, pattern matching `switch`로 불변 게임 이벤트 로그·시드 DTO·엔딩 검증 모델링에 적합
- Virtual Threads(`spring.threads.virtual.enabled=true`) 지원으로 순위표 조회 및 추후 멀티플레이 확장 대비

### Spring Boot 4.1.3 주요 의존성
| 의존성 | 용도 |
|---|---|
| `spring-boot-starter-web` | 오늘의 섬, 기록 제출, 순위표, 도감 REST API |
| `spring-boot-starter-validation` | 캐리어 칸 수 제한, 게임 틱 범위 등 요청 검증 |
| `spring-boot-starter-data-jpa` | 런 기록, 이벤트 로그, 도감 영속화 |
| `spring-boot-starter-data-redis` | 오늘의 섬 시드 및 루트별 순위표 캐싱 |
| `spring-boot-starter-actuator` | 서버 헬스체크 및 모니터링 |
| `flyway-core` / `flyway-database-postgresql` | DB 스키마 버전 관리 |
| `postgresql` / `h2` | 운영/로컬 PostgreSQL 및 무설정 로컬/테스트용 H2 |
| `springdoc-openapi-starter-webmvc-ui` (3.1.1) | Swagger UI API 문서화 |
| `lombok` | 설정 및 엔티티 보일러플레이트 축소 |

### Client 주요 의존성
| 의존성 | 용도 |
|---|---|
| `three` (`^0.187.0`) | 1인칭 3D 섬 렌더링, 안개, 인스턴싱 |
| `vite` / `typescript` | 빠른 HMR 번들링 및 정적 타입 안전성 |

## 백엔드 로컬 실행

### 1. 인프라 (선택: `postgres` 프로필 사용 시)
```bash
docker compose up -d
```

### 2. Backend (`server/`)
Java 21이 필요합니다. 저장소에는 `server/gradle/wrapper/gradle-wrapper.properties`(Gradle 8.14)만 포함되어 있고 `gradlew` 스크립트는 없으므로, 로컬에 설치된 Gradle로 Wrapper를 먼저 생성한 뒤 실행하거나 `gradle bootRun`을 직접 실행합니다. (IntelliJ IDEA로 `server/`를 열면 Gradle이 자동으로 동기화됩니다.)

```bash
cd server
gradle wrapper
./gradlew bootRun
```
- 기본 `local` 프로필은 H2 인메모리 DB로 즉시 기동됩니다 (`http://localhost:8080/api/health`, Swagger UI: `/swagger-ui.html`).
- PostgreSQL + Redis 사용 시 `./gradlew bootRun --args='--spring.profiles.active=postgres'`로 실행합니다.

클라이언트 개발 서버는 `/api` 요청을 `http://localhost:8080`에 프록시합니다.
