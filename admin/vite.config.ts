import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  base: './',
  // 서버가 이 주소를 운영자 화면의 주소로 알고 있어서, 다른 포트로 옮겨 뜨지 않게 해요.
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3001', '/sign-in': 'http://127.0.0.1:3001' },
  },
  test: { globals: true, environment: 'jsdom', include: ['test/**/*.spec.{ts,tsx}'] },
});
