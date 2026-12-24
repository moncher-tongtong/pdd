import SwiftUI

/// 워크스페이스를 만들고 바로 열어요. 조직에 아직 이름이 없으면 함께 물어요.
struct NewWorkspaceForm: View {
  private enum Field {
    case name
    case organization
  }

  let asksOrganization: Bool
  let session: Session
  let open: (String) -> Void
  @State private var name = ""
  @State private var organization = ""
  @FocusState private var focused: Field?
  @Environment(\.dismiss) private var dismiss

  /// 아직 적지 않은 칸 가운데 맨 위의 것이에요.
  private var blank: Field? {
    if name.isBlank {
      .name
    } else if asksOrganization, organization.isBlank {
      .organization
    } else {
      nil
    }
  }

  private var isBusy: Bool {
    session.errand.running == .makeWorkspace
  }

  var body: some View {
    SheetForm(width: 400, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("워크스페이스 만들기").font(.title2.weight(.semibold))
        Text("프로젝트와 사람을 따로 모아 두는 곳이에요. 만들고 나서 프로젝트와 사람을 더해요.")
          .foregroundStyle(.secondary)
      }
      Group {
        TextField("워크스페이스 이름", text: $name)
          .focused($focused, equals: .name)
          .onPlaced { focused = .name }
          .fieldBox()
        if asksOrganization {
          VStack(alignment: .leading, spacing: 6) {
            TextField("조직 이름", text: $organization)
              .focused($focused, equals: .organization)
              .fieldBox()
            Text("조직은 이 서버의 워크스페이스를 모두 묶어 부르는 이름이에요.")
              .font(.callout)
              .foregroundStyle(.secondary)
          }
        }
      }
      .textFieldStyle(.plain)
      .onSubmit(make)
      .disabled(isBusy)
      RefusalLabel(reason: session.errand.refusal)
    } actions: {
      HStack {
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
          .disabled(isBusy)
        Button(action: make) { BusyLabel(title: "만들기", isBusy: isBusy) }
          .buttonStyle(.prominent)
          .keyboardShortcut(.defaultAction)
          .disabled(blank != nil || isBusy)
      }
    }
    .interactiveDismissDisabled(isBusy)
    .onAppear { session.errand.dismissRefusal() }
  }

  private func make() {
    guard blank == nil else { return focused = blank }
    Task {
      let made = await session.makeWorkspace(
        named: name,
        organization: asksOrganization ? organization : nil,
      )
      if let made {
        dismiss()
        open(made)
      }
    }
  }
}
