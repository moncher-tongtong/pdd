import StoreKit
import SwiftUI

struct Shopfront: View {
  @State private var product: Product?
  @State private var outcome = "안 샀어요"
  @State private var ticket = Ticket.kept ?? "없음"

  var body: some View {
    List {
      Text("상품 \(product?.displayName ?? "없음")")
      Text(outcome)
      Text("넣어 둔 표 \(ticket)")
      Button("사기") { Task { await buy() } }.disabled(product == nil)
      Button("표 넣어 두기") {
        Ticket.keep("7번")
        ticket = Ticket.kept ?? "없음"
      }
    }
    .navigationTitle("가게")
    .task { product = try? await Product.products(for: ["shop.pro"]).first }
    .task {
      for await update in StoreKit.Transaction.updates where await finish(update) {
        outcome = "샀어요"
      }
    }
  }

  private func finish(_ result: VerificationResult<StoreKit.Transaction>) async -> Bool {
    guard case .verified(let transaction) = result else { return false }
    await transaction.finish()
    return true
  }

  private func buy() async {
    do {
      outcome =
        switch try await product?.purchase() {
        case .success(let result): await finish(result) ? "샀어요" : "믿을 수 없는 영수증이에요"
        case .userCancelled: "그만뒀어요"
        default: "기다려요"
        }
    } catch {
      outcome = "사지 못했어요"
    }
  }
}
