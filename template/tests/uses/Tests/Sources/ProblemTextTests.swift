import Api
import SwiftUI
import Testing

/// `ProblemText`가 macOS와 iOS에서 까닭을 똑같이 보여 주고 비우는지 확인해요.
@MainActor
struct ProblemTextTests {
  @MainActor @Observable
  final class Shelf {
    let adding: ApiAction = .init()
    let books: ApiLoad<[String]> = .init()
    var isOpen = true

    func fail(_ message: String, reload: (@MainActor () async -> Void)? = nil) async {
      await adding.run(reload: reload) { throw ApiError(status: nil, message: message) }
    }
  }

  private let shelf: Shelf = .init()
  private let screen: Screen

  init() {
    screen = Screen(ShelfView(shelf: shelf))
  }

  @Test
  func `화면을 떠났다 돌아오면 까닭이 없어요`() async throws {
    await shelf.fail("담지 못했어요.")
    try await screen.shows("담지 못했어요.")
    try await screen.press("나가기")
    try await screen.hides("책장")
    try await screen.press("들어오기")
    try await screen.shows("책장")
    try await screen.hides("담지 못했어요.")
  }

  @Test
  func `받지 못한 까닭은 화면을 떠났다 돌아와도 보여요`() async throws {
    await shelf.books.load { throw ApiError(status: nil, message: "책장을 받지 못했어요.") }
    try await screen.shows("책장을 받지 못했어요.")
    try await screen.press("나가기")
    try await screen.hides("책장")
    try await screen.press("들어오기")
    try await screen.shows("책장을 받지 못했어요.")
  }

  @Test
  func `하지 못한 뒤에 다시 받은 것이 비어도 까닭이 보여요`() async throws {
    shelf.books.value = ["느리게 읽기"]
    try await screen.shows("느리게 읽기")
    await shelf.fail("이미 없는 책이에요.") { shelf.books.value = [] }
    try await screen.shows("책이 없어요")
    // 까닭은 갈래가 바뀐 바로 뒤가 아니라 조금 뒤에 비워요.
    try await Task.sleep(for: .milliseconds(300))
    try await screen.shows("이미 없는 책이에요.")
  }

  @Test
  func `다시 해도 안 되면 새 까닭이 보이고, 되면 사라져요`() async throws {
    await shelf.fail("담지 못했어요.")
    try await screen.shows("담지 못했어요.")
    await shelf.fail("이미 담은 책이에요.")
    try await screen.shows("이미 담은 책이에요.")
    await shelf.adding.run(reload: nil) {}
    try await screen.hides("이미 담은 책이에요.")
    await shelf.fail("책장이 가득 찼어요.")
    try await screen.shows("책장이 가득 찼어요.")
  }

  @Test
  func `까닭이 여럿이면 앞의 것만 보여요`() async throws {
    await shelf.books.load { throw ApiError(status: nil, message: "책장을 받지 못했어요.") }
    try await screen.shows("책장을 받지 못했어요.")
    await shelf.fail("담지 못했어요.")
    try await screen.shows("담지 못했어요.")
    try await screen.hides("책장을 받지 못했어요.")
  }

  private struct ShelfView: View {
    let shelf: Shelf

    var body: some View {
      VStack {
        if shelf.isOpen {
          Text("책장")
          if let books = shelf.books.value, books.isEmpty {
            problem
            Text("책이 없어요")
          } else {
            problem
            ForEach(shelf.books.value ?? [], id: \.self) { Text($0) }
          }
          Button("나가기") { shelf.isOpen = false }
        } else {
          Button("들어오기") { shelf.isOpen = true }
        }
      }
    }

    private var problem: some View {
      ProblemText(shelf.adding.problem, shelf.books.problem)
    }
  }
}
