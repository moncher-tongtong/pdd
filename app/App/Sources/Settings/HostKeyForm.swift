import PDDApi
import SwiftUI

/// Fly.io에서 만든 조직 토큰을 이은 Mac에 맡겨요.
struct HostKeyForm: View {
  private enum Kind {
    case connect
  }

  let feed: Feed<ReleaseSetting>
  let client: Client
  @State private var form: Components.Schemas.HostKeyFormDto
  @State private var errand: Errand<Kind> = .init()
  @Environment(\.dismiss) private var dismiss

  init(feed: Feed<ReleaseSetting>, client: Client) {
    self.feed = feed
    self.client = client
    _form = State(initialValue: .init(org: feed.value?.org ?? "", token: ""))
  }

  var body: some View {
    let isBusy = errand.running != nil
    SheetForm(width: 460, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("Fly.io 연결하기").font(.title2.weight(.semibold))
        Text(
          "카드를 등록한 Fly.io 조직을 대시보드에서 고르고 ‘Tokens’에서 토큰을 만들어 주세요. 서버와 데이터베이스의 비용은 이 조직에 청구돼요."
        )
        .foregroundStyle(.secondary)
        .fixedSize(horizontal: false, vertical: true)
        if let page = URL(string: "https://fly.io/dashboard") {
          Link("Fly.io 열기", destination: page)
        }
      }
      Group {
        VStack(alignment: .leading, spacing: 6) {
          TextField("Fly.io 조직 이름", text: $form.org).fieldBox()
          Text("대시보드의 주소에서 fly.io/dashboard/ 뒤에 있는 이름이에요.")
            .font(.callout)
            .foregroundStyle(.secondary)
        }
        SecureField("토큰", text: $form.token).fieldBox()
      }
      .textFieldStyle(.plain)
      .autocorrectionDisabled()
      .disabled(isBusy)
      VStack(alignment: .leading, spacing: 6) {
        Text("연결하면 게스트라도 PRD의 참여자는 관리자의 승인 없이 서버를 배포할 수 있어요.")
        Text(
          "토큰은 이 프로젝트에 연결한 Mac에 저장해요. 다른 사람의 Mac일 수도 있어요. 연결을 끊거나 Mac을 바꿔도 남아 있으니 그때는 Fly.io에서 토큰을 취소해 주세요."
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
        Button { Task { await connect() } } label: { BusyLabel(title: "연결하기", isBusy: isBusy) }
          .buttonStyle(.prominent)
          .keyboardShortcut(.defaultAction)
          .disabled(form.org.isBlank || form.token.isBlank || isBusy)
      }
    }
    .interactiveDismissDisabled(isBusy)
  }

  private func connect() async {
    let isDone = await errand.run(.connect) {
      try await feed.replace(with: client.putReleaseHost(body: .json(form)).ok.body.json)
    }
    if isDone {
      dismiss()
    }
  }
}
