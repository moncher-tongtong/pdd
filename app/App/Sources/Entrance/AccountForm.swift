import PDDServerApi
import SwiftUI

/// 로그인하거나 계정을 만들어요.
struct AccountForm: View {
  enum Purpose {
    case signIn
    /// 서버를 띄운 사람의 첫 계정이에요.
    case first
    case invited
  }

  private enum Field {
    case invite
    case name
    case email
    case password
  }

  let session: Session
  @State private var purpose: Purpose
  @State private var name = ""
  @State private var email = ""
  @State private var password = ""
  @State private var invite = ""
  @FocusState private var focused: Field?

  init(session: Session, purpose: Purpose) {
    self.session = session
    _purpose = State(initialValue: purpose)
  }

  /// 아직 적지 않은 칸 가운데 맨 위의 것이에요.
  private var blank: Field? {
    if purpose == .invited, invite.isBlank {
      .invite
    } else if purpose != .signIn, name.isBlank {
      .name
    } else if email.isBlank {
      .email
    } else if password.isBlank {
      .password
    } else {
      nil
    }
  }

  var body: some View {
    CenteredForm(width: 340, spacing: 20) {
      VStack(alignment: .leading, spacing: 6) {
        Text(purpose.title).font(.title.weight(.semibold))
        Text(purpose.guide(to: session.visit?.server ?? "")).foregroundStyle(.secondary)
      }
      VStack(spacing: 10) {
        if purpose == .invited {
          TextField("초대 코드", text: $invite)
            .field(for: .code)
            .focused($focused, equals: .invite)
            .onPlaced { focused = blank }
            .fieldBox()
        }
        if purpose != .signIn {
          TextField("이름", text: $name)
            .textContentType(.name)
            .focused($focused, equals: .name)
            .fieldBox()
        }
        TextField("이메일", text: $email)
          .textContentType(.username)
          .field(for: .email)
          .focused($focused, equals: .email)
          .fieldBox()
        SecureField("비밀번호", text: $password)
          .textContentType(purpose == .signIn ? .password : .newPassword)
          .focused($focused, equals: .password)
          .fieldBox()
      }
      .textFieldStyle(.plain)
      .onSubmit(send)
      RefusalLabel(reason: session.errand.refusal)
      ViewThatFits(in: .horizontal) {
        HStack {
          main
          Spacer()
          otherwise
        }
        VStack(alignment: .leading, spacing: 20) {
          main
          otherwise
        }
      }
      .controlSize(.large)
    }
    .navigationTitle(session.visit?.server ?? "")
    .onChange(of: purpose, initial: true) { focused = blank }
  }

  private var main: some View {
    Button(action: send) {
      BusyLabel(title: purpose.verb, isBusy: session.errand.running != nil)
        .padding(.horizontal, 10)
    }
    .buttonStyle(.prominent)
    .disabled(blank != nil || session.errand.running != nil)
  }

  private var otherwise: some View {
    Button(purpose.otherwise) {
      session.errand.dismissRefusal()
      switch purpose {
      case .signIn: purpose = .invited
      case .first: session.postponesAccount = true
      case .invited: purpose = .signIn
      }
    }
    .buttonStyle(.touch(.plain))
    .foregroundStyle(.secondary)
  }

  private func send() {
    guard blank == nil else { return focused = blank }
    Task {
      switch purpose {
      case .signIn:
        await session.signIn(email: email, password: password)
      case .first,
           .invited:
        await session.join(.init(
          email: email,
          password: password,
          name: name,
          invite: purpose == .invited ? invite : nil,
        ))
      }
    }
  }
}

extension AccountForm.Purpose {
  fileprivate var title: String {
    switch self {
    case .signIn: "로그인"
    case .first: "계정 만들기"
    case .invited: "초대받은 계정 만들기"
    }
  }

  fileprivate var verb: String {
    switch self {
    case .signIn: "로그인"
    case .first,
         .invited: "만들기"
    }
  }

  /// 다른 길로 가는 버튼의 글자예요.
  fileprivate var otherwise: String {
    switch self {
    case .signIn: "초대 코드가 있어요"
    case .first: "나중에 하기"
    case .invited: "이미 계정이 있어요"
    }
  }

  fileprivate func guide(to server: String) -> String {
    switch self {
    case .signIn: "\(server)에서 쓰는 계정으로 로그인해요."
    case .first: "\(server)의 첫 계정이에요. 만들면 함께 일할 사람을 초대할 수 있어요."
    case .invited: "\(server)에 초대한 사람에게 받은 코드를 적어요."
    }
  }
}
