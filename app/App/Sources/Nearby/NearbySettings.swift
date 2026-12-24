import Network
import PDDServerApi
import SwiftUI

/// 이 Mac의 서버를 같은 네트워크의 기기에도 열지 정해요. 서버가 하나라서 이 Mac의 모든 프로젝트에 적용돼요. 바꾸면 서버를 다시 띄워요.
struct NearbySettings: View {
  let host: any NearbyHost
  let session: Session
  /// AI가 하고 있는 일이 멈추는데도 할지 묻고 있는 것이에요.
  @State private var asked: Bool?
  @State private var workCount = 0
  @State private var addresses: [String] = []

  private var isOn: Binding<Bool> {
    Binding { host.isOpenNearby } set: { isOn in
      Task {
        workCount = await host.workCount
        if workCount > 0 {
          asked = isOn
        } else {
          host.open(nearby: isOn)
        }
      }
    }
  }

  private var isAsking: Binding<Bool> {
    Binding { asked != nil } set: {
      if !$0 {
        asked = nil
      }
    }
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      SettingsCard {
        SettingsRow(
          title: "같은 네트워크의 기기에서 열기",
          guide: "iPhone과 iPad, 다른 Mac의 PDD 앱에서 이 Mac의 모든 프로젝트를 열어요. 로그인한 사람이 자기가 들어간 프로젝트만 볼 수 있어요.",
        ) {
          if host.isUp {
            Toggle("같은 네트워크의 기기에서 열기", isOn: isOn).toggleStyle(.switch).labelsHidden()
              .disabled(session.visit?.name == nil && !host.isOpenNearby)
          } else {
            ProgressView().controlSize(.small).accessibilityLabel("다시 띄우고 있어요")
          }
        }
        if session.visit?.name == nil {
          SettingsRow(title: "먼저 계정을 만들어요", guide: "다른 기기에서는 로그인해야 쓸 수 있어요.") {
            Button("계정 만들기") { session.postponesAccount = false }
          }
        }
        if host.isOpenNearby, host.isUp {
          ForEach(addresses, id: \.self) { address in
            SettingsRow(
              title: address,
              guide: address == addresses.first
                ? "다른 기기의 목록에 보이지 않으면 ‘서버에 연결’에 적어요."
                : "위의 이름으로 열리지 않을 때 적어요.",
            ) {
              CopyButton(text: address)
            }
          }
        }
        if host.isHiddenNearby {
          LocalNetworkNotice(title: "다른 기기의 목록에 보이지 않아요")
        }
      }
      Text(
        "연결을 암호화하지 않아서 같은 네트워크의 다른 사람이 비밀번호와 주고받는 글을 엿볼 수 있어요. 집이나 사무실처럼 믿는 네트워크에서만 켜요. Mac이 잠들면 다른 기기에서도 쓸 수 없어요."
      )
      .font(.callout)
      .foregroundStyle(.secondary)
    }
    .confirmationDialog(
      "AI가 하고 있는 일 \(workCount)개가 멈춰요",
      isPresented: isAsking,
      titleVisibility: .visible,
      presenting: asked,
    ) { isOn in
      Button(isOn ? "멈추고 열기" : "멈추고 닫기") { host.open(nearby: isOn) }
    } message: { _ in
      Text("바꾸려면 서버를 다시 띄워야 해요.")
    }
    .task(id: host.isUp) {
      for await _ in NWPathMonitor() {
        addresses = host.nearbyAddresses
      }
    }
  }
}
