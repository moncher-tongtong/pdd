import SwiftUI

struct Drawing: View {
  @State private var scale = 1.0
  @State private var degrees = 0.0
  @State private var strokes: [Path] = []
  @State private var level = 0.0
  @State private var pressed = "안 누름"

  var body: some View {
    VStack {
      Text("배율 \(scale.formatted(.number.precision(.fractionLength(1))))")
      Text("각도 \(degrees.formatted(.number.precision(.fractionLength(0))))")
      Rectangle().fill(.blue).frame(width: 300, height: 220)
        .accessibilityElement()
        .accessibilityLabel("사진")
        .gesture(
          MagnifyGesture().onChanged { scale = $0.magnification }
            .simultaneously(with: RotateGesture().onChanged { degrees = $0.rotation.degrees })
        )
      Canvas { context, _ in
        for stroke in strokes {
          context.stroke(stroke, with: .color(.black), lineWidth: 4)
        }
      }
      .frame(width: 300, height: 200)
      .background(.yellow)
      .accessibilityElement()
      .accessibilityLabel("도화지")
      .accessibilityIdentifier("그림판")
      .gesture(DragGesture(minimumDistance: 0).onChanged(draw))
      Text("선 \(strokes.count)개")
      Slider(value: $level).accessibilityLabel("소리").padding(.horizontal, 40)
      Text("소리 \(level.formatted(.number.precision(.fractionLength(1))))")
      Text(pressed).padding().background(.green)
        .onLongPressGesture { pressed = "길게 누름" }
        .gesture(TapGesture(count: 2).onEnded { pressed = "두 번 누름" })
    }
    .navigationTitle("그리기")
  }

  private func draw(_ value: DragGesture.Value) {
    if value.translation == .zero {
      strokes.append(Path { $0.move(to: value.location) })
    } else {
      strokes[strokes.count - 1].addLine(to: value.location)
    }
  }
}
