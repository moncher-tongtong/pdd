#if os(macOS)
import Foundation
import Observation

/// 이 Mac에 이은 폴더예요. 이 Mac을 쓰는 사람만 더할 수 있게 서버에 맡기지 않고 여기에만 적어 둬요.
@MainActor
@Observable
final class RunnerFolders {
  private static let macKey = "mac"
  private static let foldersKey = "folders"

  /// 이은 사람마다, 프로젝트의 id에서 그 앱의 폴더로 가요.
  private var folders: [String: [String: String]] {
    didSet { defaults.set(folders, forKey: Self.foldersKey) }
  }

  @ObservationIgnored private let defaults: UserDefaults

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
    folders = defaults.dictionary(forKey: Self.foldersKey) as? [String: [String: String]] ?? [:]
  }

  /// 서버가 이 Mac을 알아보는 id예요. 처음 물을 때 만들어요.
  var mac: String {
    if let mac = defaults.string(forKey: Self.macKey) {
      return mac
    }
    let mac = UUID().uuidString.lowercased()
    defaults.set(mac, forKey: Self.macKey)
    return mac
  }

  func linked(by person: String) -> [String: String] {
    folders[person] ?? [:]
  }

  func link(_ folder: String, to project: String, by person: String) {
    folders[person, default: [:]][project] = folder
  }

  func unlink(_ project: String, by person: String) {
    folders[person]?[project] = nil
  }
}
#endif
