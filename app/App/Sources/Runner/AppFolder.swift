#if os(macOS)
/// 고른 폴더에서 찾은, PDD로 만드는 앱의 저장소예요.
struct AppFolder: Decodable, Hashable, Identifiable {
  let folder: String
  let name: String

  var id: String {
    folder
  }
}
#endif
