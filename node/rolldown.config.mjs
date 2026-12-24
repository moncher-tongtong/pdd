const bundled = (input, dir, minify = true) => ({
  input,
  platform: 'node',
  // NestJS가 깔려 있을 때만 찾아 쓰는 패키지예요. 우리는 깔지 않아요.
  external: [
    /^@nestjs\/(microservices|websockets|platform-fastify)/,
    /^class-(transformer|validator)/,
    '@fastify/static',
    'typescript',
  ],
  output: {
    dir,
    entryFileNames: '[name].mjs',
    chunkFileNames: '[name]-[hash].mjs',
    // OpenAPI의 이름은 클래스 이름에서 나와요.
    keepNames: true,
    minify,
  },
});

/** 패키지 폴더를 통째로 넣지 않게 한데 묶어요. `package.json`과 러너의 스킬은 묶은 폴더 옆에 둬요. */
export default [
  // 앱 저장소가 받을 `pdd` 명령이에요.
  bundled('dist/main.js', '../.build/pdd/node'),
  // 맥앱이 띄울 러너예요.
  bundled('dist/runner/main.js', '../.build/runner/node'),
  // 올려서 운영할 서버예요. 기록에 남은 오류가 어디서 났는지 읽을 수 있게 줄이지 않아요.
  bundled('dist/hosted.js', '../.build/hosted/node', false),
];
