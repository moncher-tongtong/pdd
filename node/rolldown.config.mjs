// 앱 저장소가 받을 `pdd` 명령이에요. 패키지 폴더를 통째로 넣지 않게 한데 묶어요. 스킬은 묶은 폴더 옆의 `skills`에 둬요.
export default {
  input: 'dist/main.js',
  platform: 'node',
  // NestJS가 깔려 있을 때만 찾아 쓰는 패키지예요. 우리는 깔지 않아요.
  external: [
    /^@nestjs\/(microservices|websockets|platform-fastify)/,
    /^class-(transformer|validator)/,
    '@fastify/static',
    'typescript',
  ],
  output: {
    dir: '../.build/pdd/node',
    entryFileNames: '[name].mjs',
    chunkFileNames: '[name]-[hash].mjs',
    // OpenAPI의 이름은 클래스 이름에서 나와요.
    keepNames: true,
    minify: true,
  },
};
