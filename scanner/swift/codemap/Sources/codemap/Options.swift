import Foundation

/// 명령줄에서 받은 값이에요.
struct Options {
  var sources: [String]
  var tests: [String]
  /// xcresult 묶음이거나 묶음이 쌓이는 폴더예요.
  var results: String?
  var definition: String?
  var server: URL?
  var watches: Bool
}

extension Options {
  init(_ arguments: some Sequence<String>) throws {
    var values = [String: [String]]()
    var option = ""
    for argument in arguments {
      if argument.hasPrefix("--") {
        option = argument
        values[option] = values[option] ?? []
      } else {
        values[option, default: []].append(argument)
      }
    }
    sources = values["--sources"] ?? []
    tests = values["--tests"] ?? []
    results = values["--results"]?.first
    definition = values["--definition"]?.first
    watches = values["--watch"] != nil
    if let address = values["--send"] {
      guard let url = address.first.flatMap(URL.init(string:)) else {
        throw Failure(errorDescription: "--send 뒤에 서버 주소를 적어요")
      }
      server = url
    }
    guard server != nil || (!watches && definition == nil) else {
      throw Failure(errorDescription: "--definition과 --watch는 --send와 함께 써요")
    }
  }
}
