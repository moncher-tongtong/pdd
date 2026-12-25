import SwiftUI

struct MemoList: View {
  @State private var memos = (1...60).map { Memo(id: $0, title: "메모 \($0)", note: "\($0)번째 글") }
  @State private var starred: Set<Int> = []
  @State private var kept = 0
  @State private var pulled = 0
  @State private var word = ""
  @State private var name = ""
  @State private var isAdding = false
  @State private var isRenaming = false
  @State private var isClearing = false

  var body: some View {
    NavigationStack {
      List {
        Section("상태") {
          Text("담은 것 \(kept)")
          Text("당긴 것 \(pulled)")
          Text("이름 \(name)")
        }
        Section("메모") {
          ForEach(memos.filter { word.isEmpty || $0.title.contains(word) }) { row($0) }
            .onMove { memos.move(fromOffsets: $0, toOffset: $1) }
        }
      }
      .accessibilityIdentifier("메모 목록")
      .searchable(text: $word, prompt: "메모 찾기")
      .refreshable { pulled += 1 }
      .navigationTitle("메모장")
      .navigationDestination(for: Memo.self) { memo in
        VStack {
          Text("자세히 \(memo.title)")
          Button("담기") { kept += 1 }
        }
        .navigationTitle(memo.title)
      }
      .toolbar {
        ToolbarItem(placement: .topBarLeading) { EditButton() }
        ToolbarItem { Button("더하기", systemImage: "plus") { isAdding = true } }
        ToolbarItem(placement: .secondaryAction) { Button("모두 지우기") { isClearing = true } }
      }
      .sheet(isPresented: $isAdding) {
        NewMemo { title in memos.insert(Memo(id: 0, title: title, note: "새 글"), at: 0) }
      }
      .alert("이름을 적어요", isPresented: $isRenaming) {
        TextField("이름", text: $name)
        Button("바꾸기") {}
        Button("취소", role: .cancel) {}
      }
      .confirmationDialog("정말 지워요?", isPresented: $isClearing, titleVisibility: .visible) {
        Button("다 지우기", role: .destructive) { memos = [] }
      }
    }
  }

  private func row(_ memo: Memo) -> some View {
    NavigationLink(value: memo) {
      HStack {
        VStack(alignment: .leading) {
          Text(memo.title)
          Text(memo.note).font(.caption)
        }
        Spacer()
        Button(starred.contains(memo.id) ? "별 빼기" : "별 달기") {
          starred.formSymmetricDifference([memo.id])
        }
        .buttonStyle(.borderless)
      }
    }
    .swipeActions {
      Button("지우기", role: .destructive) { memos.removeAll { $0.id == memo.id } }
    }
    .contextMenu {
      Button("담기") { kept += 1 }
      Button("이름 바꾸기") { isRenaming = true }
    }
  }
}
