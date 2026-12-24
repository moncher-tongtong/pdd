import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    setupFiles: ['./test/setup.ts'],
    root: './',
    // git과 앱의 도구를 여러 번 띄우는 테스트는 컴퓨터가 바쁘면 기본값인 5초를 넘겨요.
    testTimeout: 30_000,
    // 테스트가 부르는 git과 mise가 이 컴퓨터에 해 둔 설정을 읽지 않게 해요.
    env: { HOME: join(tmpdir(), 'pdd-test-home') },
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
  },
});
