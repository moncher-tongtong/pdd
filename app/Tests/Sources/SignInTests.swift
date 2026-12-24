import AuthenticationServices
import Foundation
import PDDServerApi
import Testing
@testable import PDD

@MainActor
struct SignInTests {
  private let fake: FakeServer = .init()
  private let session: Session

  init() {
    session = Session(server: fake.server)
  }

  @Test
  func `RFC 7636에 적힌 보기와 같은 확인 값을 만들어요`() {
    let signIn = SignIn(verifier: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")
    #expect(signIn.challenge == "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")
  }

  @Test
  func `확인 값만 브라우저에 보내고, 그것을 만든 값은 돌아온 코드와 함께 서버에 바로 내요`() async throws {
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("minji"))
    var opened = [URL]()
    for _ in 1...2 {
      await session.signIn {
        opened.append($0)
        return try #require(URL(string: "pdd://signed-in?code=once"))
      }
    }
    #expect(session.me?.id == "minji")
    #expect(opened.map { $0.path() } == ["/sign-in/github", "/sign-in/github"])
    let forms = try fake.received("postSession", as: Components.Schemas.SignInFormDto.self)
    #expect(forms.map(\.code) == ["once", "once"])
    let challenges = forms.map { SignIn(verifier: $0.verifier).challenge }
    #expect(opened.map { $0.query() } == challenges.map { "challenge=\($0)" })
    #expect(Set(forms.map(\.verifier)).count == 2)
  }

  @Test
  func `로그인하지 못하고 돌아오면 서버가 적은 까닭을 보여 줘요`() async {
    let problem = "GitHub 로그인을 취소했어요."
    await session.signIn { _ in
      try #require(URL(string: "pdd://signed-in"))
        .appending(queryItems: [.init(name: "problem", value: problem)])
    }
    #expect(session.errand.refusal == problem)
    #expect(session.me == nil)
    #expect(fake.receivedCount(of: "postSession") == 0)
  }

  @Test
  func `로그인을 마치지 않고 브라우저를 닫으면 아무 까닭도 보여 주지 않아요`() async {
    await session.signIn { _ in throw ASWebAuthenticationSessionError(.canceledLogin) }
    #expect(session.errand.refusal == nil)
    #expect(session.errand.running == nil)
  }

  @Test
  func `아무 링크나 앱에 코드를 넣지 못하게 돌아오는 주소를 앱에 등록하지 않아요`() {
    #expect(Bundle.main.object(forInfoDictionaryKey: "CFBundleURLTypes") == nil)
  }
}
