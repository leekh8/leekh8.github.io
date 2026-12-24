---
title: "상대가 가진 카드 목록이 WebSocket으로 전송되고 있었다: 상태는 가렸는데 같이 보낸 이벤트가 샜다"
description: "직접 만든 온라인 카드 게임에서 한 참가자가 뽑은 카드 목록이 같은 방의 다른 참가자에게도 전송되고 있었습니다. 상태 스냅숏과 함께 보낸 이벤트에 카드 목록이 남아 있던 원인, 수정 전 20판을 돌린 통합 테스트가 허용 조건에 맞지 않는 카드 배열의 필드 경로를 2,946건 기록한 방법, 수신자별 이벤트 필터와 관전자 권한 제한을 다룹니다."
date: 2026-12-08
update: 2026-12-08
tags:
  - Security
  - WebSocket
  - 접근 제어
  - 정보 노출
  - OWASP
  - Node.js
  - 통합 테스트
  - 웹 보안
series: "웹 보안 기초"
category: Security
thumbnail: ""
---

> **웹 보안 기초 시리즈**
> - [입문] [웹사이트 기술 스택 탐지와 핑거프린팅 보안](/how-wappalyzer-works/)
> - [1편] [OWASP Top 10:2025 가이드](/owasp-top10-2025/)
> - [2편] [OWASP API Security Top 10:2023](/owasp-api-security-2023/)
> - [3편] [OWASP LLM Top 10:2025](/owasp-llm-top10-2025/)
> - [4편] [JWT, OAuth, 세션 보안 가이드](/jwt-oauth-session-security/)
> - [5편] [HTTP 보안 헤더 점검](/http-security-headers/)
> - [6편] **상대가 가진 카드 목록이 WebSocket으로 전송되고 있었다** (현재 글)

---

5편에서 예고한 CSP Report-Only에 앞서, 직접 만든 온라인 카드 게임에서 발견한 접근 제어 문제를 다룬다.

게임은 우노 규칙을 바꾼 웹 게임이다. Node.js 서버가 방을 관리하고 WebSocket으로 게임 상태를 보내면, 브라우저가 그 상태를 화면에 표시한다. 각자 어떤 카드를 가졌는지는 본인만 볼 수 있어야 한다. 당시 화면에는 상대의 카드 장수만 표시했다. 기존 테스트는 66개였다. WebSocket 메시지에 상대 카드가 담기는지 확인하는 테스트는 없었다.

게임을 끝까지 자동으로 진행하면서 받은 WebSocket 메시지를 검사해 보니 다른 참가자가 가진 카드 목록이 전송되고 있었다.

| 항목 | 값 |
|---|---|
| 검사 방식 | 로컬에서 서버를 띄우고 WebSocket 봇이 끝까지 한 판을 둠 |
| 수정 전 실행 | 20판 |
| 허용 조건에 맞지 않는 `hand`, `cards` 배열의 필드 경로 | **2,946건** |
| 당시 화면에 표시한 상대 정보 | 카드 장수 |
| 수정 전 테스트 수 | 66개 |

2,946건은 카드 장수가 아니라, 받은 메시지 안에서 상대 카드 목록이 들어 있던 위치(필드 경로)의 수다. 방 참가자는 브라우저 개발자 도구의 네트워크 패널에서 자신의 WebSocket 연결로 받은 메시지를 열어 그 목록을 볼 수 있었다.

## 무엇이 샜나

게임이 진행되는 동안 서버는 카드 내기나 뽑기를 처리한 뒤 방의 각 참가자에게 상태 메시지를 보낸다. 페이로드에는 현재 상태인 `state`와 직전 동작인 `lastAction`이 들어간다.

```js
send(ws, EVENT.STATE_SNAPSHOT, {
  state: room.game.snapshot(ctx.playerId),                        // 수신자별로 가린 상태
  lastAction: { actorId, topCard: room.game.topCard, events },    // 방금 일어난 일
});
```

수정 전에도 `snapshot(playerId)`는 수신자 본인의 카드 목록만 담았다. 다른 참가자에 대해서는 카드 장수만 보냈다. 아래는 지금 코드다.

```js
players: this.players.map(p => ({
  id: p.id,
  handCount: p.hand.length,
  // 본인 카드 목록만 넣는다. 관전자(playerId 없음)는 누구의 카드 목록도 받지 않는다
  hand: forPlayerId && p.id === forPlayerId ? p.hand : undefined,
})),
```

문제는 같은 메시지의 `lastAction.events`였다. 게임 엔진이 한 수를 처리하며 만든 이벤트 목록을 그대로 방 참가자 모두에게 보냈다. 이벤트 목록에는 공개 범위를 제한해야 할 카드 정보가 두 종류 있었다.

| 이벤트 | 담긴 것 | 받아야 하는 사람 | 실제로 받은 사람 |
|---|---|---|---|
| `drew` | 일반 뽑기로 뽑은 카드 목록 `cards` (누적 뽑기의 `drewPending`은 장수만 담음) | 뽑은 본인 | 방 참가자 모두 |
| `colorRoulette` | 특수 카드 대상자의 카드 목록 `hand` | 없음. 색을 고른 뒤 `revealHand`로 참가자에게 공개 | 방 참가자 모두 |

```mermaid
%%{init: {'theme': 'neutral'}}%%
flowchart LR
  E[게임 엔진<br/>한 수 처리] --> S["snapshot(수신자)<br/>상대는 카드 장수만"]
  E --> V["events<br/>카드 목록 그대로"]
  S --> M[상태 메시지]
  V --> M
  M --> A[참가자 A]
  M --> B[참가자 B]
  M --> C[참가자 C]
```

서버는 `snapshot()`에서 상대의 카드 목록을 가렸지만, 같은 메시지의 `lastAction.events`에는 그 목록을 그대로 담았다. 당시 화면은 상대의 카드 장수만 표시했기 때문에, 그 목록이 전송된다는 사실을 화면만 보고는 알 수 없었다.

볼 권한이 없는 참가자에게 다른 참가자의 카드 목록을 보냈으므로 OWASP Top 10:2025의 A01 접근 제어 실패(Broken Access Control)에 해당한다[^owasp-a01]. CWE-200이 설명하는 민감한 정보 노출 사례이기도 하다[^cwe-200].

## 기존 테스트가 못 잡은 이유

기존 테스트 66개는 게임 규칙, 상태 복원, WebSocket 핸들러 동작(메시지 제한, 재접속, 퇴장 등)을 확인했다. 수신자가 볼 권한이 없는 카드 목록까지 받는지는 어느 테스트도 확인하지 않았다.

| 테스트 | 확인한 것 | 확인하지 않은 것 |
|---|---|---|
| 게임 엔진 테스트 | 규칙대로 카드가 움직이는가 | 누구에게 무엇을 보내는가 |
| 상태 복원 테스트 | 복원 후 플레이어 수 | 수신자마다 다른 참가자의 카드 목록까지 받았는지 |
| WebSocket 핸들러 테스트 | 메시지 제한, 재접속, 이름, 퇴장 | 보낸 메시지에 상대 카드가 들어 있는가 |

볼 권한이 없는 참가자에게 카드 목록이 전송된 문제는 `handler.js`가 스냅숏과 원본 이벤트를 한 메시지에 담는 과정에서 생겼다. `snapshot()`의 반환값만 검사하면 핸들러가 같은 메시지에 붙이는 `lastAction.events`는 검증하지 못한다. 그래서 통합 테스트는 소켓으로 실제로 받은 메시지를 검사한다.

## 받은 메시지를 검사하는 통합 테스트

통합 테스트는 로컬에서 Node 서버를 띄우고 WebSocket으로 봇을 연결한다. 지금 구성은 참가자 봇 4개와 관전자 연결 1개다. 봇은 현재 상태에서 낼 수 있는 카드 중 하나를 고르거나 카드를 뽑는다. 참가자 봇과 관전자는 받은 메시지마다 아래 함수를 실행한다.

```js
/** 받은 데이터에 볼 권한이 없는 카드 목록이 들어 있는가. viewerId=null 은 관전자 */
function leakedHands(msg, viewerId) {
  const found = [];
  const walk = (v, path) => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`)); return; }
    for (const [k, x] of Object.entries(v)) {
      if ((k === 'hand' || k === 'cards') && Array.isArray(x) && x.length) {
        const owner = v.id ?? v.targetId ?? null;
        const okMine   = viewerId && owner === viewerId;                        // 내 카드
        const okDrew   = viewerId && k === 'cards' && v.type === 'drew'
                         && msg.data?.lastAction?.actorId === viewerId;         // 내가 뽑은 카드
        const okReveal = viewerId && v.type === 'revealHand';                   // 규칙상 공개
        if (!(okMine || okDrew || okReveal)) found.push(`${path}.${k}`);
      }
      walk(x, `${path}.${k}`);
    }
  };
  walk(msg.data, msg.event);
  return found;
}
```

받은 메시지의 `data`를 재귀로 탐색해 비어 있지 않은 `hand`, `cards` 배열을 찾는다. 허용 조건 3가지 중 어느 것도 충족하지 않으면 그 필드 경로를 기록한다. 경로를 미리 정해 두지 않으므로, 새 이벤트도 같은 이름의 배열을 쓰면 검사 대상에 들어간다. `deck`처럼 배열 이름이 다르면 이 함수는 그 배열을 검사하지 않는다.

통합 테스트는 카드가 모두 140장인지, 탈락하지 않은 참가자가 가진 카드가 0장이 되면 판이 끝나는지도 확인한다. 카드를 뽑거나 룰렛에서 색을 고른 뒤에는 차례가 규칙대로 넘어가는지 확인한다. 판마다 시간과 행동 횟수에 상한을 두어 멈추지 않고 끝나는지도 본다. 이 과정에서 규칙 버그 3건을 같이 고쳤다.

| 찾은 문제 | 기록 |
|---|---|
| 상대 카드 목록 전송 | 수정 전 20판에서 2,946건 |
| 차례가 순방향으로 돌 때 카드를 뽑은 사람이 탈락하면 바로 다음 참가자를 건너뜀 | 20판에서 7건 |
| 0, 7, 10, 전원 쉼 카드를 마지막 장으로 내면 승리 판정을 건너뜀 | 재현 |
| 덱에 카드가 얼마 남지 않았을 때 뽑는 도중 덱을 보충하지 않아 누적된 장수만큼 카드를 뽑지 못함 | 재현 (+10 중 7장) |

## 고친 것: 수신자별 이벤트 필터

Node 서버와 Cloudflare Worker는 모두 이벤트를 보내기 전에 같은 `eventsFor()` 함수로 수신자에게 보낼 내용을 고른다.

```js
// 이전: 엔진이 만든 이벤트를 그대로 방 참가자 모두에게
lastAction: { actorId, topCard: room.game.topCard, events }

// 이후: 수신자마다 거른다
lastAction: { actorId, topCard: room.game.topCard, events: eventsFor(events, ctx.playerId, actorId) }
```

```js
export function eventsFor(events = [], viewerId = null, actorId = null) {
  return events.map(e => {
    if (!e || typeof e !== 'object') return e;
    if (e.type === 'drew' && 'cards' in e) {
      if (viewerId && viewerId === actorId) return e;   // 뽑은 본인은 카드 목록까지 받는다
      const { cards, ...rest } = e;
      return rest;                                      // 다른 수신자는 카드 목록만 빼고 받는다
    }
    if (e.type === 'colorRoulette' && 'hand' in e) {
      const { hand, ...rest } = e;                      // 공개 전에는 대상자의 카드 목록을 아무에게도 보내지 않는다
      return rest;
    }
    if (e.type === 'revealHand' && 'hand' in e) {
      if (viewerId) return e;                           // 규칙상 참가자에게는 공개
      const { hand, ...rest } = e;
      return { ...rest, handCount: hand.length };       // 관전자는 hand 대신 handCount
    }
    return e;
  });
}
```

고친 뒤 통합 테스트를 300판으로 늘려 돌렸다. 300판이 모두 끝났고, 허용 조건에 맞지 않아 기록된 필드 경로와 불변식 위반은 각각 0건이었다.

> **주의**: `eventsFor()`는 이벤트 종류를 이름으로 나열한다. 카드 목록이 담긴 새 이벤트 종류를 여기에 추가하지 않으면 그대로 전송된다. 통합 테스트에서 그 이벤트를 받았을 때, `data`에 비어 있지 않은 `hand`나 `cards` 배열이 있고 어느 허용 조건에도 해당하지 않으면 실패로 기록한다. 필터는 이름을 아는 이벤트만 거르고, 테스트는 이름을 몰라도 이 조건에 맞으면 잡는다.

## 관전 모드에서 막은 문제

이벤트 필터와 관전 모드를 같은 커밋에서 추가했다. 서버는 관전자 연결에 플레이어 ID를 주지 않는다. OWASP WebSocket 보안 치트시트는 연결이 성립한 뒤에도 동작마다 권한을 확인하라고 권고한다[^owasp-ws].

| 위험 | 막은 방법 |
|---|---|
| 관전자가 카드를 내거나 채팅을 보냄 | 관전 중에는 방 나가기와 핑만 허용하고, 나머지 요청에는 오류를 돌려줌 |
| 관전자가 참가자의 카드 목록을 받음 | `snapshot(null)`, `eventsFor(..., null)`. 카드 목록 없이 카드 장수만 보냄 |
| 여러 방 코드를 넣어 보며 다른 사람의 게임을 관전함 | 방 코드가 16진수 6자리인지 검사. 같은 연결에서 존재하지 않는 방 코드로 5번 관전을 요청하면 연결을 끊음 (정원 초과는 세지 않음) |
| 관전자가 많아지면 서버가 더 많은 메시지를 보내야 함 | 방당 동시 관전자 10명 |
| 사람이 다 나간 방에 관전자만 남음 | 방을 닫을 때 관전자에게 알리고 방의 관전자 목록에서 뺌 |

```js
// 관전자가 보낼 수 있는 동작. 나머지(수 두기, 채팅, 방 만들기)는 막는다
const SPECTATOR_ACTIONS = new Set([ACTION.LEAVE_ROOM, ACTION.PING]);

if (clients.get(ws)?.spectator && !SPECTATOR_ACTIONS.has(action))
  return send(ws, EVENT.ERROR, { code: ERROR_CODE.SPECTATOR_READ_ONLY, message: '관전 중에는 할 수 없습니다' });
```

6자리 16진수 방 코드는 약 1,677만 가지다. 실패 횟수는 연결마다 따로 세므로 다시 접속하면 0부터 센다. 공개 서비스로 운영한다면 여러 연결에 걸친 반복 시도를 막도록 IP 단위 제한을 더해야 한다.

## 정리: 비공개 정보를 다루는 실시간 서버의 점검 항목

```mermaid
%%{init: {'theme': 'neutral'}}%%
flowchart TD
  A[보낼 메시지 조립] --> B{수신자가 누구인가}
  B -->|본인| C[본인 카드 목록 포함]
  B -->|다른 참가자| D[상태에는 상대의 카드 장수만<br/>룰렛 공개 이벤트에는 대상자의 카드 목록 포함]
  B -->|관전자| E[공개 상태와 이벤트, 참가자별 카드 장수만]
  C --> F[소켓 전송]
  D --> F
  E --> F
  F --> G[통합 테스트가 받은 메시지의 data를 검사]
```

| 원칙 | 이 게임에서 |
|---|---|
| 한 메시지에 실리는 필드마다 공개 범위를 정한다 | `state`는 `snapshot()`, `events`는 `eventsFor()`가 수신자별로 거른다 |
| 서버 구현이 둘이면 필터를 공유한다 | Node 서버와 Worker가 같은 `eventsFor()`를 가져다 쓴다 |
| 검사는 받는 쪽에서 한다 | 함수 반환값 대신 소켓으로 받은 메시지의 `data`를 재귀로 검사한다 |
| 어느 허용 조건에도 해당하지 않으면 실패로 기록한다 | 비어 있지 않은 `hand`, `cards` 배열이 허용 조건 3가지 중 어느 것도 충족하지 않으면 그 필드 경로를 기록한다 |
| 읽기 전용 역할에 허용할 동작을 목록으로 정한다 | 관전자는 방 나가기와 핑만 보낼 수 있다 |

## 실무 체크리스트

- [ ] 클라이언트로 보내는 메시지에서 상태 말고 같이 실리는 필드(이벤트 목록, 직전 동작, 디버그 정보)를 나열한다
- [ ] 각 필드가 수신자에게 공개해도 되는 정보만 담는지 확인한다
- [ ] 서버 구현이 여러 개(Node, 서버리스, 테스트용)라면 공개 범위를 거르는 함수를 공유하는지 확인한다
- [ ] 실제 연결로 받은 메시지에 수신자가 볼 권한이 없는 정보가 들어 있는지 검사한다
- [ ] 민감한 필드 이름을 정하고, 수신 데이터의 중첩된 위치까지 탐색해 허용 조건을 적용한다
- [ ] 브라우저 개발자 도구의 네트워크 패널에서 WebSocket 메시지를 열어 상대의 비공개 정보가 들어 있는지 확인한다
- [ ] 관전자처럼 읽기 전용 역할이 보낼 수 있는 메시지를 허용 목록으로 정한다
- [ ] 방 코드나 초대 코드로 들어가는 기능에는 실패 횟수 제한을 두고, 연결별로 세는지 IP별로 세는지 적어 둔다
- [ ] 화면에 안 보인다는 이유로 전송 내용 검사를 생략하지 않는다

## 다음 글에서는

응답 헤더를 바꿀 수 없는 정적 호스팅에서 `<meta>`로 적용할 수 있는 CSP의 범위를 살펴본다. 위반 보고를 수집할 수 있는 환경에서 그 결과로 정책을 좁혀 가는 방법도 다룬다.

## 참고문헌

[^owasp-a01]: OWASP. "A01:2025 Broken Access Control". https://owasp.org/Top10/2025/A01_2025-Broken_Access_Control/
[^cwe-200]: MITRE. "CWE-200: Exposure of Sensitive Information to an Unauthorized Actor". https://cwe.mitre.org/data/definitions/200.html
[^owasp-ws]: OWASP Cheat Sheet Series. "WebSocket Security Cheat Sheet" (Message-Level Authorization). https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html

---

## 이어서 읽기

- [OWASP Top 10:2025 가이드](/owasp-top10-2025/)
- [OWASP API Security Top 10:2023](/owasp-api-security-2023/)
- [HTTP 보안 헤더 점검](/http-security-headers/)
