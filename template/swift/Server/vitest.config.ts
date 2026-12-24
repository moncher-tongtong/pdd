import { defineConfig } from 'vitest/config';

/** 맵과 PDD 서버가 결과를 읽을 수 있게 JSON으로도 남겨요. */
export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
    reporters: ['default', 'json'],
    outputFile: { json: '../.build/server-test.json' },
  },
});
