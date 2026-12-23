const USAGE = `쓰는 법:
  pdd init [--platform swift] [--name <이름>] [--bundle <번들 ID>] [--template <폴더>] [--no-install]
                                               빈 폴더에 PDD로 만드는 앱의 뼈대를 깔아요. 템플릿은 이 버전의 태그에서
                                               받고, --template을 주면 그 폴더의 것을 써요
  pdd start                                    Xcode 워크스페이스를 만들어 열고, 브라우저에 맵을 열어요
  pdd serve [--port 3000] [--host 127.0.0.1] [--name <도메인>]
                                               맵을 보여 주는 서버를 띄워요. --port 0이면 빈 포트를 고르고,
                                               --host 0.0.0.0이면 같은 네트워크의 기기에도 열어요. IP 주소와
                                               .local 이름이 아닌 도메인으로 열려면 --name에 적어요
  pdd check <제품 정의> [구조]                 코드와 맵이 맞는지 봐요. 구조를 주지 않으면 표준 입력에서 읽어요
  pdd invite                                   비밀번호를 잊었을 때 서버를 띄운 사람이 다시 정할 초대 코드를 만들어요
  pdd openapi                                  서버가 받고 내놓는 것을 OpenAPI로 적어 내놓아요`;

export function usage(problem?: string): number {
  console.error(problem ? `${problem}\n\n${USAGE}` : USAGE);
  return 2;
}
