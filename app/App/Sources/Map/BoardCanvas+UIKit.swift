#if !os(macOS)
import SwiftUI

/// SwiftUI로 그린 내용을 `BoardScroller` 위에 놓아요.
struct BoardCanvas<Content: View>: UIViewControllerRepresentable {
  final class Controller: UIViewController {
    let scroller: BoardScroller = .init()
    let host: UIHostingController<BoardSheet<Content>>
    var focus: CGRect?

    init(_ sheet: (BoardZoom) -> BoardSheet<Content>) {
      host = UIHostingController(rootView: sheet(scroller.zoom))
      host.sizingOptions = []
      host.safeAreaRegions = []
      host.view.backgroundColor = .clear
      super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder _: NSCoder) {
      fatalError("init(coder:) has not been implemented")
    }

    override func loadView() {
      view = scroller
    }

    override func viewDidLoad() {
      super.viewDidLoad()
      addChild(host)
      scroller.addSubview(host.view)
      host.didMove(toParent: self)
    }
  }

  let size: CGSize
  let focus: CGRect?
  let remote: BoardRemote
  let clear: () -> Void
  @ContentBuilder let content: Content

  func makeUIViewController(context _: Context) -> Controller {
    let controller = Controller(sheet)
    remote.scroller = controller.scroller
    return controller
  }

  func updateUIViewController(_ controller: Controller, context _: Context) {
    let scroller = controller.scroller
    controller.host.rootView = sheet(zoom: scroller.zoom)
    scroller.resize(to: size)
    if controller.focus != focus {
      controller.focus = focus
      // 고르면 함께 열리는 시트가 판을 가린 뒤에 재야 해요.
      Task { scroller.reveal(focus) }
    }
  }

  private func sheet(zoom: BoardZoom) -> BoardSheet<Content> {
    BoardSheet(size: size, zoom: zoom, clear: clear) { content }
  }
}
#endif
