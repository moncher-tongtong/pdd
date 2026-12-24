import { defineConfig } from 'orval';

/** 운영자 서버가 적은 OpenAPI에서 부르는 코드와 타입을 만들어요. 만든 것은 고치지 않고 다시 만들어요. */
export default defineConfig({
  admin: {
    input: '../.build/openapi-admin.json',
    output: {
      target: './src/api/admin.ts',
      client: 'react-query',
      httpClient: 'fetch',
      clean: true,
      override: {
        mutator: { path: './src/http.ts', name: 'http' },
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  },
});
