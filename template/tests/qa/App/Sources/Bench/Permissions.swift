import LocalAuthentication
import PhotosUI
import SwiftUI
import UserNotifications

struct Permissions: View {
  let place: LivePlace
  @State private var item: PhotosPickerItem?
  @State private var photo = "없음"
  @State private var alerts = "모름"
  @State private var lock = "잠김"

  var body: some View {
    List {
      Text("위치 \(place.text)")
      Text("알림 \(alerts)")
      Text("고른 사진 \(photo)")
      Text("자물쇠 \(lock)")
      Button("내 위치") { place.ask() }
      Button("알림 받기") {
        Task {
          let isAllowed = try? await UNUserNotificationCenter.current()
            .requestAuthorization(options: .alert)
          alerts = isAllowed == true ? "받음" : "안 받음"
        }
      }
      PhotosPicker("사진 고르기", selection: $item, matching: .images)
      Button("얼굴로 열기") { Task { await unlock() } }
    }
    .navigationTitle("허락")
    .task(id: item) {
      guard let item else { return }
      photo = await (try? item.loadTransferable(type: Data.self)) == nil ? "못 읽음" : "있음"
    }
  }

  private func unlock() async {
    do {
      try await LAContext().evaluatePolicy(
        .deviceOwnerAuthenticationWithBiometrics,
        localizedReason: "자물쇠를 열어요",
      )
      lock = "열림"
    } catch {
      lock = "못 엶"
    }
  }
}
