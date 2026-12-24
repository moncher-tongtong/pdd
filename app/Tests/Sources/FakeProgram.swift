import Foundation
import PDDServerApi
@testable import PDD

/// 러너 대신 켜는 작은 셸 스크립트예요. 켜진 것과 받은 줄과 꺼진 것을 폴더에 남겨요.
struct FakeProgram {
  struct Order: Decodable, Equatable {
    let server: String
    let token: String
    let folders: [String: String]
  }

  /// 줄을 받을 때마다 하는 일이 하나씩 늘었다고 알리고, 입력이 닫히면 꺼져요.
  static let counting = #"""
    while read -r line; do
      echo "$line" >> orders; n=$((n + 1)); echo "{\"working\":$n}"
    done
    """#

  let folder: URL
  /// 앱이 부르는 말이에요.
  let words: [String]

  /// 셸 설정이 남기는 말까지 흉내 내려고 `startup`을 러너에 앞서 돌려요.
  init(_ script: String, startup: String = "") throws {
    folder = FileManager.default.temporaryDirectory
      .appending(path: "Runner's \(UUID())", directoryHint: .isDirectory)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let main = folder.appending(path: "main.sh").path(percentEncoded: false)
    try """
      cd "$(dirname "$0")"; echo 켰어요 >> starts
      \(script)
      echo 껐어요 >> ends
      """
    .write(toFile: main, atomically: true, encoding: .utf8)
    try "\(startup)\neval \"$1\"".write(
      to: folder.appending(path: "shell.sh"),
      atomically: true,
      encoding: .utf8,
    )
    words = ["/bin/sh", main]
  }

  var shell: [String] {
    ["/bin/sh", folder.appending(path: "shell.sh").path(percentEncoded: false)]
  }

  var starts: Int {
    lines(of: "starts").count
  }

  var ends: Int {
    lines(of: "ends").count
  }

  var orders: [Order] {
    get throws {
      try lines(of: "orders").map { try JSONDecoder().decode(Order.self, from: Data($0.utf8)) }
    }
  }

  func remove() throws {
    try FileManager.default.removeItem(at: folder)
  }

  private func lines(of file: String) -> [Substring] {
    (try? String(contentsOf: folder.appending(path: file), encoding: .utf8))?
      .split(separator: "\n") ?? []
  }
}
