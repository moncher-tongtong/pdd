const USAGE = `쓰는 법:
  pdd init [--platform mac|ios] [--name <이름>] [--bundle <번들 ID>] [--template <폴더>] [--no-install]
                                               빈 폴더에 PDD로 만드는 앱과 서버의 뼈대를 깔아요. 플랫폼을 주지 않으면
                                               맥앱이에요. 템플릿은 이 버전의 태그에서 받고, --template을 주면 그
                                               폴더의 것을 써요
  pdd check <제품 정의> [구조]                 코드와 맵이 맞는지 봐요. 구조를 주지 않으면 표준 입력에서 읽어요
  pdd openapi [--server|--admin]               프로젝트가 받고 내놓는 것을 OpenAPI로 적어 내놓아요. --server를 주면
                                               로그인과 프로젝트의 목록처럼 서버 전체의 것을, --admin을 주면
                                               서비스를 운영하는 사람이 쓰는 것을 적어요
  pdd client <OpenAPI 파일> <폴더>             앱의 서버가 적은 규격에서 앱이 부를 Swift 코드를 만들어요
  pdd compatible <앞의 OpenAPI> <새 OpenAPI>   이미 배포한 앱이 새 서버에서도 그대로 동작하는지 봐요
  pdd docs <이름이나 경로> [--sdk macosx]      이 컴퓨터의 SDK에서 API의 모양과 쓸 수 있는 버전을 찾아요. 찾은 문서의
                                               경로를 주면 Apple 문서를 읽어요
  pdd untested <DerivedData> <소스 폴더>...    앱의 마지막 테스트가 한 번도 돌리지 않은 코드를 찾아요. 커버리지를 켜고
                                               테스트를 모두 돌린 다음에 써요. --qa를 주면 \`pdd qa\`로 켜 본 앱이
                                               돌린 것까지 봐요
  pdd qa --server <서버 폴더> --derived-data <폴더> [--api <OpenAPI 파일> <소스 폴더>...] -- <시험 명령>...
                                               시험 명령이 도는 동안 진짜 서버를 띄우고, 앱을 처음 깐 때로 되돌리거나
                                               연결을 끊는 것처럼 시험 안에서 할 수 없는 일을 해 줘요. --api를 주면
                                               앱이 부르는 요청을 시나리오가 모두 겪었는지도 봐요
  pdd crash <앱 이름> --in <폴더> --since <초>   그때부터 그 폴더에 든 앱이 꺼진 까닭과 자리를 보여요`;

export function usage(problem?: string): number {
  console.error(problem ? `${problem}\n\n${USAGE}` : USAGE);
  return 2;
}
