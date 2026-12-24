/// 서버가 바뀌었다고 알리는 것이에요. 만든 코드의 것은 한 모듈에만 있어서, 어느 모듈을 쓰는 파일에서도 적을 수 있게 다시 적어요.
enum Topic: String, CaseIterable {
  case map
  case idea
  case request
  case chat
  case reply
  case prd
  case task
  case build
  case release
  case team
  case directory
}
