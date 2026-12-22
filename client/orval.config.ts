import { defineConfig } from 'orval';

/** 서버가 적은 OpenAPI에서 맵을 받는 코드와 타입을 만들어요. 만든 것은 고치지 않고 다시 만들어요. */
export default defineConfig({
  pdd: {
    input: './openapi.json',
    output: {
      mode: 'tags-split',
      target: './src/shared/api/generated',
      client: 'react-query',
      httpClient: 'fetch',
      clean: true,
      override: {
        mutator: { path: './src/shared/api/http.ts', name: 'http' },
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  },
});
