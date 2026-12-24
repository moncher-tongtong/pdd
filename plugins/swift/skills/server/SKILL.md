---
name: server
description: 앱 저장소의 `Server/`에서 요청을 더하거나 고치고, 데이터를 저장하거나 판단하는 TypeScript 코드를 쓸 때 써요.
---

# 서버 쓰기

기능 하나가 `Server/src/features/<기능>` 폴더 하나예요. 이미 있는 기능의 모양을 따라요. 파일의 이름과 층, 데이터를 읽고 쓰는 자리는 `Server/test/layers.spec.ts`가 검사해요.

| 파일 | 맡는 일 |
|---|---|
| `<기능>.routes.ts` | 요청과 답의 모양을 zod로 정하고 store를 불러요. store가 쓸 타입도 여기서 `z.infer`로 내보내요 |
| `<기능>.store.ts` | 규칙을 판단하고 저장해요 |
| `<기능>.spec.ts` | 규칙을 HTTP로 불러 확인해요 |

- 앱이 다시 계산하지 않게 보여 줄 모양으로 답해요. 정렬, 개수, 남은 시간, 지금 할 수 있는지를 서버가 정해요.
- 규칙에 걸린 요청은 `Refusal`을 던져요. 그 글은 앱이 사용자에게 그대로 보여 주니 제품의 말로 적어요. 입력의 규칙은 zod 스키마에 같은 글로 적어요.
- 시각은 `core.now()`로만 읽어요. 테스트가 `clock.now`를 바꿔요.
- 여러 번 쓰는 일은 `core/database.ts`의 `transaction`으로 묶어요.
- 테이블은 `migrations`에 다음 번호의 파일로 더해요. 값의 범위와 유일해야 하는 것은 SQL의 제약으로 막아요.
- 새 npm 패키지는 더하지 않아요. Node와 이미 있는 것으로 써요.
- 응답의 이름은 `.openapi('Note')`로, 요청은 `tags`와 `operationId`로 정해요. 앱의 `NotesApi.addNote`가 여기서 나와요.
- 앱의 코드로 옮길 수 있게 적어요. 이름 붙인 응답이 없을 수 있으면 `z.union([Note, z.null()])`로, 쿼리에서 고르는 값은 `z.enum(['…']).openapi('Kind')`로 적고, 요청 본문의 한 칸에 `.nullable()`과 `.optional()`을 함께 붙이지 않아요.
