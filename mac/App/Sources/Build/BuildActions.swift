import PDDApi
import SwiftUI

/// 지금 만들거나 합치거나 취소할 수 있으면 그 버튼이에요. 도는 동안에는 얼마나 지났는지도 보여 줘요.
struct BuildActions: View {
  let request: Request
  let workspace: Workspace
  @State private var desk: BuildDesk

  init(request: Request, workspace: Workspace) {
    self.request = request
    self.workspace = workspace
    _desk = State(initialValue: BuildDesk(id: request.id, workspace: workspace))
  }

  /// 합치기 전에 묻는 창에서는 까닭도 그 창에서 보여 줘요.
  private var showsRefusal: Binding<Bool> {
    Binding { desk.errand.refusal != nil && !desk.isConfirming } set: { isShown in
      if !isShown {
        desk.errand.dismissRefusal()
      }
    }
  }

  var body: some View {
    let action = desk.action(on: request)
    HStack(spacing: 10) {
      if let blocked = action?.blocked {
        Text(blocked)
          .font(.callout)
          .foregroundStyle(.tertiary)
          .lineLimit(1)
          .help(blocked)
      }
      if let build = desk.build.value, build.doing != nil {
        ViewThatFits(in: .horizontal) {
          BusyNote(text: request.phase.value1.label, since: build.startedAt).font(.callout)
          ProgressView().controlSize(.mini)
        }
      }
      BuildButton(phase: request.phase.value1, action: action?.kind.value1, desk: desk)
        .disabled(action?.blocked != nil || desk.errand.running != nil)
        .popover(isPresented: showsRefusal, arrowEdge: .bottom) {
          RefusalLabel(reason: desk.errand.refusal).padding(14).frame(maxWidth: 360)
        }
    }
    .buttonBorderShape(.capsule)
    .task { await desk.build.follow(workspace.live) }
    .sheet(isPresented: $desk.isConfirming, onDismiss: desk.errand.dismissRefusal) {
      MergeSheet(desk: desk, toaster: workspace.toaster)
    }
  }
}
