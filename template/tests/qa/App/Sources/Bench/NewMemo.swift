import SwiftUI

struct NewMemo: View {
  let add: (String) -> Void
  @State private var title = ""
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    NavigationStack {
      Form { TextField("제목", text: $title) }
        .navigationTitle("새 메모")
        .toolbar {
          ToolbarItem(placement: .cancellationAction) { Button("취소") { dismiss() } }
          ToolbarItem(placement: .confirmationAction) {
            Button("저장") {
              add(title)
              dismiss()
            }
            .disabled(title.isEmpty)
          }
        }
    }
    .presentationDetents([.medium])
  }
}
