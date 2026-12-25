#if os(macOS)
import PDDServerApi
import SwiftUI

/// 폴더를 잇기 전에, 이 Mac이 무엇을 하고 무엇을 서버로 보내는지 알리고 동의를 받아요.
struct LinkSheet: View {
  let app: AppFolder
  let target: LinkTarget
  let open: (String) -> Void
  @State private var name: String
  @State private var errand: Errand<AppFolder> = .init()
  @Environment(Runner.self) private var runner
  @Environment(\.dismiss) private var dismiss

  private var isBusy: Bool {
    errand.running != nil
  }

  /// 프로젝트의 Mac은 그대로 두고 내가 시킨 일만 이 Mac이 하는지예요.
  private var isMine: Bool {
    if case .mine = target { true } else { false }
  }

  private var askers: String {
    if isMine {
      "내가 요청한 대화, 요약, PRD 쓰기, 구현만 해요."
    } else {
      "앱의 저장소가 GitHub에 있으면 내가 요청한 대화, 요약, PRD 쓰기, 구현만 하고, 없으면 프로젝트에 있는 사람이 요청한 것을 모두 해요."
    }
  }

  init(app: AppFolder, target: LinkTarget, open: @escaping (String) -> Void) {
    self.app = app
    self.target = target
    self.open = open
    _name = State(initialValue: app.name)
  }

  var body: some View {
    SheetForm(width: 460, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("이 Mac을 연결할까요?").font(.title2.weight(.semibold))
        Text(app.folder.shortPath)
          .foregroundStyle(.secondary)
          .lineLimit(1)
          .truncationMode(.middle)
      }
      destination
      VStack(alignment: .leading, spacing: 12) {
        fact("person.badge.key", "내 Claude나 Codex 계정으로 AI가 작업해요", """
          \(askers) 내가 시작한 구현은 다른 참여자가 ‘구현 계속하기’를 눌러도 이 Mac에서 해요.
          """)
        fact("hammer", "AI가 쓴 코드를 보호 장치(샌드박스) 없이 이 Mac에서 실행해요", """
          앱의 저장소가 GitHub에 있으면 이 Mac의 GitHub 계정으로 브랜치를 푸시하고 PR을 만들어 합쳐요. 없으면 이 Mac의 main에만 합쳐요.
          """)
        if !isMine {
          fact("paperplane", "배포를 설정하면 앱과 서버도 이 Mac에서 배포해요", """
            게스트라도 PRD의 참여자면 관리자의 승인 없이 이 Mac에서 앱을 App Store 심사에 제출하고 서버를 배포할 수 있어요. App Store Connect 키와 Fly.io 토큰도 이 Mac에 저장해요.
            """)
        }
        fact("arrow.up.circle", "이런 정보를 Nod 서버로 보내요", """
          코드의 구조, 제품 정의, 대화, PRD, AI가 파일에 쓴 글, 바뀐 코드, 앱 화면의 스크린샷, 플래그와 지표, App Store Connect의 앱과 심사 상태, 앱 서버의 주소와 구성, API, 실패한 검사와 배포의 로그, 앱 서버의 로그예요.
          """)
        fact("power", "이 Mac에서 Nod를 켜 둔 동안만 AI가 작업해요")
      }
      RefusalLabel(reason: errand.refusal)
    } actions: {
      HStack {
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
          .disabled(isBusy)
        Button { Task { await link() } } label: { BusyLabel(title: "동의하고 연결하기", isBusy: isBusy) }
          .buttonStyle(.prominent)
          .keyboardShortcut(.defaultAction)
          .disabled(name.isBlank || isBusy)
      }
    }
    .interactiveDismissDisabled(isBusy)
  }

  @ContentBuilder
  private var destination: some View {
    switch target {
    case .new(let workspace):
      VStack(alignment: .leading, spacing: 6) {
        TextField("프로젝트 이름", text: $name)
          .textFieldStyle(.plain)
          .fieldBox()
          .onSubmit { Task { await link() } }
          .disabled(isBusy)
        Text("워크스페이스: \(workspace.title)").font(.callout).foregroundStyle(.secondary)
      }

    case .existing(let project):
      Text("프로젝트: \(project.name)")
      if !runner.leads(project) {
        fact("arrow.left.arrow.right", project.mac.map {
          "지금은 다른 Mac에 연결돼 있어요: \($0.value1.name)"
        } ?? "다른 Mac에서 작업하던 프로젝트라면", """
          먼저 그 Mac에서 main을 푸시해 주세요. PR로 올리지 않은 구현은 이 Mac에서 처음부터 다시 시작해야 해요.
          """)
      }

    case .mine(let project):
      Text("프로젝트: \(project.name)")
    }
  }

  private func fact(_ symbol: String, _ title: String, _ detail: String = "") -> some View {
    HStack(alignment: .firstTextBaseline, spacing: 10) {
      Image(systemName: symbol)
        .glyphColumn(width: 18)
        .foregroundStyle(.secondary)
        .accessibilityHidden(true)
      VStack(alignment: .leading, spacing: 2) {
        Text(title)
        if !detail.isEmpty {
          Text(detail).font(.callout).foregroundStyle(.secondary)
        }
      }
      .fixedSize(horizontal: false, vertical: true)
    }
  }

  private func link() async {
    guard !name.isBlank else { return }
    var linked: String?
    await errand.run(app) {
      linked = try await runner.link(app, to: target, named: name)
    }
    if let linked {
      dismiss()
      open(linked)
    }
  }
}
#endif
