public import PDDApi
import SwiftUI

/// 방금 만든 초대 코드예요. 서버가 다시 보여 주지 않아서 여기서 옮겨 가야 해요.
struct InviteSheet: View {
  /// 같은 서버의 다른 프로젝트에 이미 들어와 있는 사람이 할 일이에요.
  private static let known = "이미 이 서버에서 로그인했으면 프로젝트 목록의 ‘초대 코드 넣기’에 적어요."

  let invite: Invite
  let name: String
  /// 이미 계정이 있어서 비밀번호만 다시 정하는지예요.
  let isReset: Bool
  let server: URL
  @Environment(\.nearbyHost) private var nearbyHost
  @Environment(\.dismiss) private var dismiss

  private var until: Date {
    Date(timeIntervalSince1970: invite.expiresAt)
  }

  /// 초대받은 사람이 붙을 주소예요. 이 기기에서만 열리는 서버면 없어요.
  private var address: String? {
    if let nearbyHost {
      if nearbyHost.isOpenNearby {
        nearbyHost.nearbyAddresses.first
      } else {
        nil
      }
    } else if ["127.0.0.1", "localhost"].contains(server.host()) {
      nil
    } else {
      server.absoluteString
    }
  }

  private var guide: String {
    if isReset {
      "로그인 화면의 ‘초대 코드가 있어요’에서 코드와 새 비밀번호를 적으면 돼요."
    } else if nearbyHost?.isOpenNearby == true {
      "앱에서 ‘가까이 있는 Mac’의 이 Mac을 누르거나 ‘서버에 연결’로 주소를 열고, 로그인 화면의 ‘초대 코드가 있어요’에 코드를 적으면 돼요. \(Self.known)"
    } else {
      "앱에서 ‘서버에 연결’로 주소를 열고, 로그인 화면의 ‘초대 코드가 있어요’에 코드를 적으면 돼요. \(Self.known)"
    }
  }

  var body: some View {
    SheetForm(width: 440, padding: 24, spacing: 18) {
      VStack(alignment: .leading, spacing: 6) {
        Text(isReset ? "\(name) 님의 비밀번호 다시 정하기" : "\(name) 님 초대하기")
          .font(.title2.weight(.semibold))
        Text(
          "이 코드는 지금만 보여요. \(until, format: .dateTime.month().day().hour().minute())까지 한 번 쓸 수 있어요."
        )
        .foregroundStyle(.secondary)
      }
      VStack(spacing: 10) {
        HStack {
          Text(invite.code).font(.title2.monospaced()).textSelection(.enabled)
          Spacer()
          CopyButton(text: invite.code)
        }
        if !isReset, let address {
          HStack {
            Text(address).monospaced().textSelection(.enabled)
            Spacer()
            CopyButton(text: address)
          }
        }
      }
      .padding(14)
      .raisedBox(edge: Theme.edge)
      if !isReset, let nearbyHost, !nearbyHost.isOpenNearby {
        Label(
          "이 Mac의 프로젝트는 지금 이 Mac에서만 열려요. 설정의 ‘다른 기기’에서 먼저 열어요.",
          systemImage: "exclamationmark.triangle",
        )
        .foregroundStyle(Theme.waiting)
        .fixedSize(horizontal: false, vertical: true)
      }
      VStack(alignment: .leading, spacing: 6) {
        Text(isReset ? "\(name) 님에게 이 코드를 보내요." : "\(name) 님에게 이 코드와 서버 주소를 보내요.")
        Text(guide).foregroundStyle(.secondary)
      }
      .fixedSize(horizontal: false, vertical: true)
    } actions: {
      HStack {
        Spacer()
        Button("닫기") { dismiss() }.keyboardShortcut(.cancelAction)
      }
    }
  }
}

extension Components.Schemas.InviteDto: @retroactive Identifiable {
  public var id: String {
    code
  }
}
