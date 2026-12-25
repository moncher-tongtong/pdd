import PDDApi
import SwiftUI

/// PRD를 정말 지울지 물어요. 탭 배치에서 속성 시트가 떠 있으면 본문에서는 물을 수 없어서, 본문과 속성에 모두 붙이고 보이는 쪽에서 물어요.
struct RemovalDialog: ViewModifier {
  let request: Request
  let window: WindowDesk
  let project: ProjectDesk
  let isInProperties: Bool

  private var isAsking: Binding<Bool> {
    let desk = project.requestDesk
    let isCovered = window.arrangement == .tabs && desk.panel.isShowing(.properties)
    return Binding { desk.removing == request.id && isCovered == isInProperties } set: { isAsking in
      if !isAsking {
        desk.removing = nil
      }
    }
  }

  private var warning: String {
    let gone = "PRD, AI와 나눈 대화, 구현하던 코드가 모두 지워지고 되돌릴 수 없어요."
    return request.direct ? gone : "\(gone) 아이디어와 의견은 남아서 다듬은 뒤 다시 컨펌할 수 있어요."
  }

  func body(content: Content) -> some View {
    content.confirmationDialog(
      "‘\(request.label)’ PRD를 지울까요?",
      isPresented: isAsking,
      titleVisibility: .visible,
    ) {
      Button("지우기", role: .destructive) {
        Task {
          await project.requestDesk.errand(on: request.id)
            .remove(request, of: project, from: window)
        }
      }
      Button("취소", role: .cancel) {}
    } message: {
      Text(warning)
    }
  }
}
