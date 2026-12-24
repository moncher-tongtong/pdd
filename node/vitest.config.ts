import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    setupFiles: ['./test/setup.ts'],
    root: './',
    // 테스트가 띄운 서버도 홈 폴더의 `.pdd`에 저장하지 않게 해요.
    env: { HOME: join(tmpdir(), 'pdd-test-home') },
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
  },
});
