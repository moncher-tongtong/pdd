/// 목록에서 함께 보여 줄 묶음이에요.
struct ListGroup<Item: Identifiable>: Identifiable {
  let title: String
  let items: [Item]

  var id: String {
    title
  }
}
