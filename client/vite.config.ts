import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/** 빌드한 화면은 서버 패키지 안에 넣어서 `pdd serve` 하나로 같이 나가요. */
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  base: './',
  build: { outDir: '../node/dist/client', emptyOutDir: true },
  // 서버는 화면과 주소가 같은 것만 받아서 Host를 바꾸지 않고 넘겨요.
  server: { proxy: { '/api': { target: 'http://127.0.0.1:3000', changeOrigin: false } } },
  test: { globals: true, environment: 'jsdom', include: ['test/**/*.spec.{ts,tsx}'] },
});
