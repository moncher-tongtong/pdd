import StoreKitTest

final class ShopQA: Scenario {
  func test_사려다_그만두고_다시_사요() async throws {
    let store = try openStore()
    try await openShop(phone)
    try await store.setSimulatedError(.generic(.userCancelled), forAPI: .purchase)
    try await phone.press("사기")
    try await phone.shows("그만뒀어요")
    try await store.setSimulatedError(nil, forAPI: .purchase)
    try await phone.press("사기")
    try await phone.shows("샀어요", within: .seconds(15))
  }

  func test_지웠다_깔면_산_것을_되살려요() async throws {
    _ = try openStore()
    try await openShop(phone)
    try await phone.press("사기")
    try await phone.shows("샀어요", within: .seconds(15))
    try await phone.reinstall()
    try await openStore().buyProduct(identifier: "shop.pro")
    try await openShop(phone)
    try await phone.shows("샀어요", within: .seconds(15))
  }

  func test_키체인에_넣은_것은_다시_켜도_남고_새로_시작하면_사라져요() async throws {
    try await openShop(phone)
    try await phone.shows("넣어 둔 표 없음")
    try await phone.press("표 넣어 두기")
    try await phone.shows("넣어 둔 표 7번")
    try await phone.quit()
    try await openShop(phone)
    try await phone.shows("넣어 둔 표 7번")
    try await phone.finish()
    let fresh = try await Phone(for: self)
    try await openShop(fresh)
    try await fresh.shows("넣어 둔 표 없음")
  }

  private func openStore() throws -> SKTestSession {
    let store = try SKTestSession(configurationFileNamed: "Shop")
    store.resetToDefaultState()
    store.clearTransactions()
    store.disableDialogs = true
    return store
  }

  private func openShop(_ phone: Phone) async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("가게")
  }
}
