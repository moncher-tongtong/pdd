import PDDApi
import SwiftUI

/// 지금 만들거나 합치거나 배포하거나 취소할 수 있으면 그 버튼이에요. 도는 동안에는 얼마나 지났는지도 보여 줘요.
struct BuildActions: View {
  enum Place {
    /// 본문 위의 줄이에요.
    case bar
    /// 속성의 맨 위예요. 폭을 다 써요.
    case properties
  }

  let request: Request
  let place: Place
  let toaster: Toaster
  @Bindable var desk: BuildDesk
  @Narrow private var isNarrow

  /// 합치기 전에 묻는 창에서는 까닭도 그 창에서 보여 줘요.
  private var showsRefusal: Binding<Bool> {
    Binding { desk.errand.refusal != nil && !desk.isConfirming } set: { isShown in
      if !isShown {
        desk.errand.dismissRefusal()
      }
    }
  }

  var body: some View {
    Group {
      switch place {
      case .bar:
        VStack(alignment: .trailing, spacing: 2) {
          HStack(spacing: 10) {
            if !isNarrow {
              obstacle.lineLimit(1)
            }
            progress
            button.fixedSize()
          }
          if isNarrow {
            obstacle.multilineTextAlignment(.trailing)
          }
        }

      case .properties:
        VStack(alignment: .leading, spacing: 8) {
          button.buttonSizing(.flexible).controlSize(.large)
          obstacle
          progress
        }
        .padding(.bottom, isIdle ? 0 : 24)
      }
    }
    .buttonBorderShape(.capsule)
    .sheet(isPresented: $desk.isConfirming, onDismiss: desk.errand.dismissRefusal) {
      MergeSheet(desk: desk, toaster: toaster)
    }
    .onDisappear { desk.isConfirming = false }
    // 묻는 사이에 다시 만들었으면 앞의 화면을 보고 합치지 않게, 처음부터 다시 보게 해요.
    .onChange(of: desk.build.value?.head) { seen, _ in
      if seen != nil {
        desk.isConfirming = false
      }
    }
  }

  private var isIdle: Bool {
    desk.action(on: request) == nil && desk.build.value?.doing == nil
  }

  private var button: some View {
    let action = desk.action(on: request)
    return BuildButton(request: request, action: action?.kind.value1, desk: desk)
      .disabled(action?.blocked != nil || desk.errand.running != nil)
      .popover(isPresented: showsRefusal, arrowEdge: .bottom) {
        RefusalLabel(reason: desk.errand.refusal)
          .padding(14)
          .frame(maxWidth: 360)
          .presentationCompactAdaptation(.popover)
      }
  }

  /// 지금 누를 수 없는 까닭이에요.
  @ContentBuilder private var obstacle: some View {
    if let blocked = desk.action(on: request)?.blocked {
      Text(blocked).font(.callout).foregroundStyle(.secondary).help(blocked)
    }
  }

  @ContentBuilder private var progress: some View {
    if let build = desk.build.value, build.doing != nil, request.phase.value1 != .canceling {
      ViewThatFits(in: .horizontal) {
        BusyNote(text: request.phaseLabel, since: build.startedAt).font(.callout)
        ProgressView().controlSize(.mini)
      }
    }
  }
}
