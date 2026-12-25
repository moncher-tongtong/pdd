import PDDApi
import SwiftUI

/// 워크스페이스에 있는 사람은 바로 더하고, 처음 오는 사람은 이름을 적어 초대해요.
struct NewMemberForm: View {
  let roles: [Role]
  let desk: TeamDesk
  @State private var name = ""
  @State private var seat: Seat = .init(roles: [], manages: false)
  @State private var isGuest = false
  @FocusState private var isNaming: Bool
  @Environment(\.dismiss) private var dismiss

  private var isAdding: Bool {
    desk.errands.isRunning(.newMember)
  }

  private var candidates: [Candidate] {
    desk.people.value?.candidates ?? []
  }

  var body: some View {
    SheetForm(width: 460, padding: 24, spacing: 20) {
      Text("사람 추가하기").font(.title2.weight(.semibold))
      if !candidates.isEmpty {
        VStack(alignment: .leading, spacing: 8) {
          Text("워크스페이스에 있는 사람").font(.headline)
          SheetCard(count: candidates.count) {
            ForEach(candidates, id: \.id) { CandidateRow(candidate: $0, desk: desk) }
          }
        }
      }
      VStack(alignment: .leading, spacing: 12) {
        VStack(alignment: .leading, spacing: 4) {
          Text("새로 초대할 사람").font(.headline)
          Text("추가하면 이 사람에게 보낼 초대 코드가 나와요.").foregroundStyle(.secondary)
        }
        TextField("이름", text: $name)
          .textFieldStyle(.plain)
          .focused($isNaming)
          // 바로 더할 사람이 있으면 화면 자판이 그 목록을 가리지 않게 둬요.
          .onPlaced { isNaming = candidates.isEmpty }
          .fieldBox()
          .onSubmit(add)
        if !roles.isEmpty {
          Text("맡을 역할").font(.callout).foregroundStyle(.secondary)
          WrapLayout {
            ForEach(roles, id: \.id) { role in
              Button(role.label) { seat.toggle(role.id) }
                .buttonStyle(.pill(isSelected: seat.roles.contains(role.id)))
            }
          }
        }
        SettingsCard {
          SettingsRow(title: "관리자로 지정하기", guide: "사람과 역할, 누가 결정하는지를 정해요.") {
            Toggle("관리자로 지정하기", isOn: $seat.manages).toggleStyle(.switch).labelsHidden()
          }
          if newcomer == .choice {
            SettingsRow(title: "이 프로젝트만 보여 주기", guide: "끄면 워크스페이스에 공개한 다른 프로젝트도 보고 들어갈 수 있어요.") {
              Toggle("이 프로젝트만 보여 주기", isOn: $isGuest).toggleStyle(.switch).labelsHidden()
            }
          }
        }
        if newcomer == .guest {
          Text("이 프로젝트만 볼 수 있어요.").foregroundStyle(.secondary)
        }
      }
      .disabled(isAdding)
      RefusalLabel(reason: desk.errands.refusals[.newMember])
    } actions: {
      HStack {
        Spacer()
        Button("닫기", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
          .disabled(isAdding)
        Button(action: add) { BusyLabel(title: "추가하고 초대하기", isBusy: isAdding) }
          .buttonStyle(.prominent)
          .keyboardShortcut(.defaultAction)
          .disabled(name.isBlank || isAdding)
      }
    }
    .interactiveDismissDisabled(isAdding)
    .onAppear { desk.errands.dismissRefusal(.newMember) }
  }

  private var newcomer: Components.Schemas.Newcomer? {
    desk.people.value?.newcomer.value1
  }

  private func add() {
    guard !name.isBlank else { return }
    Task {
      await desk.addMember(.init(
        roles: seat.roles,
        manages: seat.manages,
        name: name,
        guest: isGuest,
      ))
    }
  }
}
