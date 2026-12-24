/// 사람을 다루는 묶음에서 띄우는 시트예요. 새 사람을 더하면 초대 코드로 바뀌어요.
enum PeopleSheet: Hashable, Identifiable {
  case adding
  case invited(Invitation)

  var id: Self {
    self
  }
}
