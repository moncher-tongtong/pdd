import Foundation
import PDDApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct ReleaseScreenTests {
  private let fake: FakeServer = .init()
  private let window: WindowDesk

  init() {
    window = WindowDesk(fake)
  }

  private func shown(_ release: Release, merged: [Request] = []) async throws -> [String] {
    window.project.release.replace(with: release)
    window.project.requests.replace(with: [.fixture(merged)])
    let screen = ReleaseScreen(window: window, project: window.project)
    let view = try await ViewWindow(screen.frame(width: 900, height: 700))
    defer { view.window.close() }
    return try await view.spoken() + view.written()
  }

  @Test
  func `심사하는 버전과 기다리는 기능을 나누고, 누르지 않고 함께 나가는 것을 알려요`() async throws {
    let texts = try await shown(Release(
      current: .init(value1: .init(
        name: "1.3.0 버전",
        text: "심사 중",
        stuck: false,
        since: 0,
        features: [
          .init(requestId: "a", label: "검색", carried: false),
          .init(requestId: "b", label: "정렬", carried: true),
        ],
      )),
      queue: [.init(requestId: "c", label: "공유", at: 0)],
      queueNote: "1.3.0 버전의 심사가 끝나면 모아서 바로 제출해요.",
      past: [],
    ))
    for text in ["1.3.0 버전", "심사 중", "검색", "정렬", "함께 배포", "공유 대기 취소"] {
      #expect(texts.contains(text))
    }
    #expect(!texts.contains("다시 제출"))
  }

  @Test
  func `멈춘 배포는 까닭을 보여 주고 다시 제출하게 해요`() async throws {
    let texts = try await shown(Release(
      current: .init(value1: .init(
        name: "1.3.0 버전",
        text: "심사에서 반려됐어요.",
        stuck: true,
        since: 0,
        features: [],
      )),
      queue: [],
      past: [],
    ))
    #expect(texts.contains("심사에서 반려됐어요."))
    #expect(texts.contains("다시 제출"))
  }

  @Test
  func `심사하는 앱과 따로 서버의 배포도 보여 주고, 멈추면 다시 배포하게 해요`() async throws {
    let texts = try await shown(Release(
      current: .init(value1: .init(
        name: "1.3.0 버전",
        text: "심사 중",
        stuck: false,
        since: 0,
        features: [],
      )),
      server: .init(value1: .init(
        name: "서버",
        text: "서버가 응답하지 않아요.",
        stuck: true,
        since: 0,
        features: [.init(requestId: "a", label: "검색 빠르게 하기", carried: false)],
      )),
      queue: [],
      past: [.init(name: "서버", at: 0, features: [])],
    ))
    for text in ["1.3.0 버전", "심사 중", "서버", "서버가 응답하지 않아요.", "검색 빠르게 하기", "다시 배포"] {
      #expect(texts.contains(text))
    }
    #expect(!texts.contains("다시 제출"))
  }

  @Test
  func `잇기 전에는 까닭을 한 번만 적고 설정으로 보내요`() async throws {
    let blocked = "설정의 배포에서 연결해야 해요."
    var requests = ["a", "b"].map { Request.fixture(id: $0, phase: .merged) }
    for index in requests.indices {
      requests[index].actions = [.init(kind: .init(value1: .release), blocked: blocked)]
    }
    let texts = try await shown(Release(blocked: blocked, queue: [], past: []), merged: requests)
    #expect(texts.count { $0.contains(blocked) } == 1)
    #expect(texts.contains("배포 설정"))
    #expect(texts.count { $0 == "인사말 바꾸기 배포" } == 2)
  }
}
