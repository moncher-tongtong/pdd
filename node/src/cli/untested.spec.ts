import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { untested } from './untested.js';

/** `//!`가 붙은 줄만 테스트가 돌리지 않아요. */
const SHELF = String.raw`import SwiftUI

struct Shelf: View {
  @AppStorage("sort") private var sort = "제목"
  private let spacing = 4.0
  let title: String?
  let count: Int
  let save: () -> Void
  @State private var isAdding = false

  var body: some View {
    VStack(spacing: spacing) {
      if let title { //!
        Text(title)
      }
      Text(title ?? "제목 없음")
      Text("Please try again or return the book")
      if count == 0 {
        Text("비었어요")
      }
      // 다 읽었으면
      else { //!
        Text("\(count)권")
      }
      Text(count == 0 ? "담아요" : "더 담아요") //!
      switch count {
      case 0: Text("영")
      case 1: Text("하나") //!
      default: EmptyView()
      }
      Button("담기", action: keep) //!
      Button("닫기") { isAdding = false } //!
    }
    .background {
      if isAdding { //!
        Color.red
      }
      Text((try? AttributedString(markdown: "글")) ?? AttributedString("글"))
      Text("\(isAdding ? "please try again" : "ok")") //!
      if count == 0 {
        Text("비었어요")
      } else { //!
        Text("더 담아요")
      }
    }
    .background {
      if #available(macOS 15, *) {
        Text("새 화면")
      } else {
        Text("옛 화면")
      }
    }
    .onAppear { keep() }
  }

  private func keep() {
    save()
  }
}

#Preview {
  Shelf(title: "책장", count: 1, save: {})
}
`;
const COUNTER = String.raw`import Foundation
import os

public struct Counter {
  public private(set) var count = 0

  public func label(_ count: Int?) -> String {
    guard let count else { return "" }
    let text = "\(count)권" //!
    return text
  }

  public mutating func add(_ values: [Int]) {
    for value in values {
      guard value > 0 else { continue }
      if value > 100 { count += 100 } else { count += value } //!
    }
  }

  public func read(_ text: String) -> Int {
    do {
      return try number(text)
    } catch { //!
      return 0
    }
  }

  public func log(_ names: [String]?) {
    guard let names else { assertionFailure("이름이 없어요"); return }
    Logger(subsystem: "shelf", category: "log").debug("이름 \(names.map { $0.count })개")
  }

  public func look() -> String {
    if #available(macOS 15, *) { return "새것" }
    return "옛것"
  }

  private func number(_ text: String) throws -> Int {
    guard let number = Int(text) else { throw CocoaError(.formatting) } //!
    return number
  }
}

@MainActor
public final class Worker {
  private var work: Task<Void, Never>?

  public init() {}

  isolated deinit {
    work?.cancel()
  }
}

final class Watcher: NSObject {
  deinit { //!
    print("끝")
  }
}
`;
const APP = `import SwiftUI

@main
struct ShelfApp {
  static func main() { print("켜졌어요") }
}
`;
const ADAPTER = `import UserNotifications

struct Notifier {
  func ask() async throws -> Bool {
    try await UNUserNotificationCenter.current().requestAuthorization()
  }
}
`;
/** 시나리오가 돌린 척하는 어댑터예요. 돌지 않은 갈래가 남아 있어요. */
const USED_ADAPTER = `struct Clock {
  func read(_ isBroken: Bool) -> Int {
    if isBroken { return 0 }
    return 1
  }
}
`;
const TESTS = `import SwiftUI
import Testing
@testable import Shelf

@MainActor
struct ShelfTests {
  @Test func shelf() {
    let window = NSWindow(contentRect: CGRect(x: 0, y: 0, width: 400, height: 400), styleMask: [], backing: .buffered, defer: false)
    window.contentView = NSHostingView(rootView: Shelf(title: nil, count: 0, save: {}))
    window.contentView?.layoutSubtreeIfNeeded()
    var counter = Counter()
    counter.add([0, 1])
    #expect(counter.label(nil).isEmpty)
    #expect(counter.read("3") == 3)
    #expect(counter.look() == "새것")
    #expect(Clock().read(false) == 1)
    counter.log([])
    _ = Worker()
  }
}
`;
const PACKAGE = `// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Shelf",
  platforms: [.macOS(.v14)],
  products: [.library(name: "Shelf", targets: ["Shelf"])],
  targets: [
    .target(name: "Shelf", path: "책장"),
    .testTarget(name: "ShelfTests", dependencies: ["Shelf"], path: "ShelfTests"),
  ]
)
`;

const marked = (file: string, source: string): string[] =>
  source.split('\n').flatMap((line, index) => (line.endsWith('//!') ? `${file}:${index + 1}` : []));

describe.skipIf(process.platform !== 'darwin')('untested', () => {
  const app = realpathSync(mkdtempSync(join(tmpdir(), 'pdd-')));
  const derivedData = join(app, 'dd');
  const code = join(app, '책장');

  beforeAll(async () => {
    const files = {
      'Package.swift': PACKAGE,
      '책장/Shelf.swift': SHELF,
      '책장/Counter.swift': COUNTER,
      '책장/ShelfApp.swift': APP,
      '책장/Adapters/Notifier.swift': ADAPTER,
      '책장/Adapters/Clock.swift': USED_ADAPTER,
      'ShelfTests/ShelfTests.swift': TESTS,
    };
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(app, path)), { recursive: true });
      writeFileSync(join(app, path), text);
    }
    const flags = ['-enableCodeCoverage', 'YES', '-derivedDataPath', derivedData];
    const command = ['test', '-scheme', 'Shelf', '-destination', 'platform=macOS,arch=arm64', ...flags];
    await promisify(execFile)('xcodebuild', command, { cwd: app, maxBuffer: 2 ** 26 });
  }, 120_000);

  afterEach(() => vi.restoreAllMocks());

  const run = async (...folders: string[]): Promise<{ status: number; said: string[] }> => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const status = await untested([derivedData, ...folders]);
    return { status, said: error.mock.calls.map(([line]) => String(line)) };
  };

  it('돌지 않은 코드만 모두 찾고, 앱을 켜는 파일과 OS에 넘기는 코드는 보지 않아요', async () => {
    const { status, said } = await run(code);
    expect(status).toBe(1);
    expect(said.slice(1).map((line) => /(\w+\.swift:\d+) /.exec(line)?.[1])).toEqual([
      ...marked('Counter.swift', COUNTER),
      ...marked('Shelf.swift', SHELF),
    ]);
    expect(said.join('\n')).toContain('Button("닫기") ⟪{ isAdding = false }⟫');
  });

  it('시나리오까지 돌렸으면 앱을 켜는 파일도 보고, OS에 넘기는 파일은 한 번은 돌았는지 봐요', async () => {
    const { status, said } = await run('--qa', code);
    expect(status).toBe(1);
    expect(said.slice(1).filter((line) => /ShelfApp|Adapters/.test(line))).toEqual([
      expect.stringContaining('Adapters/Notifier.swift: ⟪파일 전체⟫'),
      expect.stringContaining('ShelfApp.swift:5 '),
    ]);
  });

  it('한글이 든 경로를 자모로 풀어 적어도 같은 파일로 봐요', async () => {
    const { said } = await run(code.normalize('NFD'));
    expect(said.join()).toContain('Counter.swift');
  });

  it('잰 코드가 없는 폴더를 주면 통과하지 않아요', async () => {
    const { status, said } = await run(join(app, 'ShelfTests/없는 폴더'));
    expect(status).toBe(1);
    expect(said.join()).toContain('찾지 못했어요');
  });

  it('테스트한 다음 고친 코드가 있으면 통과하지 않아요', async () => {
    const later = Date.now() / 1000 + 60;
    utimesSync(join(code, 'Counter.swift'), later, later);
    const { status, said } = await run(code);
    expect(status).toBe(1);
    expect(said.join()).toContain('고친 코드가 있어요');
  });
});
