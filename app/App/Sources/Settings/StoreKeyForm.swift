import PDDApi
import SwiftUI
import UniformTypeIdentifiers

/// App Store Connect에서 만든 열쇠를 이은 Mac에 맡겨요.
struct StoreKeyForm: View {
  private enum Kind {
    case read
    case connect
  }

  let feed: Feed<ReleaseSetting>
  let client: Client
  @State private var form: Components.Schemas.StoreKeyFormDto = .init(
    issuer: "",
    key: "",
    secret: "",
  )
  @State private var isPicking = false
  @State private var errand: Errand<Kind> = .init()
  @Environment(\.dismiss) private var dismiss

  private var isBusy: Bool {
    errand.running != nil
  }

  private var isReady: Bool {
    [form.issuer, form.key, form.secret].allSatisfy { !$0.isBlank }
  }

  var body: some View {
    SheetForm(width: 460, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("App Store Connect 연결하기").font(.title2.weight(.semibold))
        Text("‘사용자 및 액세스’의 ‘통합’에서 관리 권한으로 팀 키를 만들고 .p8 파일을 받아 주세요.")
          .foregroundStyle(.secondary)
          .fixedSize(horizontal: false, vertical: true)
        if let page = URL(string: "https://appstoreconnect.apple.com/access/integrations/api") {
          Link("App Store Connect 열기", destination: page)
        }
      }
      Group {
        TextField("Issuer ID", text: $form.issuer).fieldBox()
        HStack(spacing: 10) {
          Button(form.secret.isEmpty ? ".p8 파일 고르기" : "다른 파일 고르기") { isPicking = true }
          if !form.secret.isEmpty {
            Label("파일을 읽었어요", systemImage: "checkmark").foregroundStyle(Theme.passed)
          }
        }
        TextField("키 ID", text: $form.key).fieldBox()
      }
      .textFieldStyle(.plain)
      .autocorrectionDisabled()
      .disabled(isBusy)
      VStack(alignment: .leading, spacing: 6) {
        Text("연결하면 게스트라도 PRD의 참여자는 관리자의 승인 없이 앱을 App Store 심사에 제출할 수 있어요.")
        Text(
          "키 파일은 이 프로젝트에 연결한 Mac에 저장해요. 다른 사람의 Mac일 수도 있어요. 연결을 끊거나 Mac을 바꿔도 남아 있으니 그때는 App Store Connect에서 키를 취소해 주세요."
        )
      }
      .font(.callout)
      .foregroundStyle(.secondary)
      .fixedSize(horizontal: false, vertical: true)
      RefusalLabel(reason: errand.refusal)
    } actions: {
      HStack {
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
          .disabled(isBusy)
        Button { Task { await connect() } } label: { BusyLabel(
          title: "연결하기",
          isBusy: errand.running == .connect,
        ) }
        .buttonStyle(.prominent)
        .keyboardShortcut(.defaultAction)
        .disabled(!isReady || isBusy)
      }
    }
    .interactiveDismissDisabled(isBusy)
    .fileImporter(
      isPresented: $isPicking,
      allowedContentTypes: [UTType(filenameExtension: "p8") ?? .data],
    ) { picked in
      Task { await read(picked) }
    }
  }

  /// 파일의 이름은 `AuthKey_<키 ID>.p8`이라서 키 ID도 함께 채워요.
  private func read(_ picked: Result<URL, any Error>) async {
    await errand.run(.read) {
      let file = try picked.get()
      let isOpened = file.startAccessingSecurityScopedResource()
      defer {
        if isOpened {
          file.stopAccessingSecurityScopedResource()
        }
      }
      form.secret = try String(contentsOf: file, encoding: .utf8)
      let name = file.deletingPathExtension().lastPathComponent
      if name.hasPrefix("AuthKey_") {
        form.key = String(name.dropFirst("AuthKey_".count))
      }
    }
  }

  private func connect() async {
    let isDone = await errand.run(.connect) {
      try await feed.replace(with: client.putReleaseKey(body: .json(form)).ok.body.json)
    }
    if isDone {
      dismiss()
    }
  }
}
