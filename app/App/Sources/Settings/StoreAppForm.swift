import PDDApi
import SwiftUI

/// 배포할 앱과, 버전마다 스토어에 적을 것을 정해요.
struct StoreAppForm: View {
  private typealias Form = Components.Schemas.ReleaseSettingFormDto

  private enum Kind {
    case save
  }

  let setting: ReleaseSetting
  let feed: Feed<ReleaseSetting>
  let client: Client
  /// 고치고 아직 저장하지 않은 것이에요.
  @State private var draft: Form?
  @State private var errand: Errand<Kind> = .init()

  private var saved: Form {
    Form(
      app: setting.app?.value1.id ?? "",
      notes: setting.notes ?? "",
      exempt: setting.exempt,
    )
  }

  /// 저장한 것과 같아지면 고친 것으로 치지 않아요. 그래야 다른 사람이 바꾼 것이 가려지지 않아요. 저장하는 동안에는 무엇이 저장될지 몰라서 그대로 둬요.
  private var form: Binding<Form> {
    Binding { draft ?? saved } set: { draft = $0 == saved && errand.running == nil ? nil : $0 }
  }

  var body: some View {
    let isReady = !form.wrappedValue.app.isEmpty && !form.wrappedValue.notes.isBlank
    VStack(alignment: .leading, spacing: 12) {
      SettingsCard {
        SettingsRow(title: "배포할 앱", guide: "App Store Connect에 먼저 만들어 둔 앱이에요.") {
          Picker("배포할 앱", selection: form.app) {
            if form.wrappedValue.app.isEmpty {
              Text("골라 주세요").tag("")
            }
            ForEach(setting.apps, id: \.id) { Text($0.name).tag($0.id) }
          }
          .menuLine()
        }
        VStack(alignment: .leading, spacing: 8) {
          Text("‘이 버전의 새로운 기능’에 적을 글")
          ProseField(
            title: "‘이 버전의 새로운 기능’에 적을 글",
            prompt: "쓰기 편하게 다듬고 오류를 고쳤어요.",
            text: form.notes,
            lines: 2 ... 8,
            lineHeight: 19,
          )
          .font(.body)
          .fieldBox()
          Text("새 버전을 배포할 때마다 이 글을 번역 없이 모든 언어에 똑같이 넣어요.")
            .font(.callout)
            .foregroundStyle(.secondary)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        SettingsRow(
          title: "수출 규정 신고가 필요 없는 암호화만 써요",
          guide: "HTTPS처럼 시스템이 제공하는 암호화만 쓰는 앱이면 켜 주세요. 다른 암호화를 쓰면 App Store Connect에서 수출 규정 질문에 직접 답해 주세요.",
        ) {
          Toggle("수출 규정 신고가 필요 없는 암호화만 써요", isOn: form.exempt)
            .toggleStyle(.switch)
            .labelsHidden()
        }
      }
      RefusalLabel(reason: errand.refusal)
      Button { Task { await save() } } label: {
        BusyLabel(title: "저장하기", isBusy: errand.running != nil)
      }
      .buttonStyle(.touch(.prominent))
      .disabled(form.wrappedValue == saved || !isReady || errand.running != nil)
    }
  }

  private func save() async {
    await errand.run(.save) {
      let sent = form.wrappedValue
      try await feed.replace(with: client.putReleaseSetting(body: .json(sent)).ok.body.json)
      if draft == sent {
        draft = nil
      }
    }
  }
}
