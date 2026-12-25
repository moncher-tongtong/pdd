/** 어느 서버든 같은 `ApiClient.swift`예요. 태그마다 만드는 `HTTP…Api`가 이걸로 주고받아요. */
export const API_CLIENT = String.raw`public import Foundation
import os

/// 요청이 실패한 까닭이에요.
public struct ApiError: LocalizedError, Equatable, Sendable {
  /// 화면을 떠나는 것처럼 태스크가 취소됐을 때 던져요. 사용자에게 알리지 않아도 돼요.
  public static let cancelled = ApiError(status: nil, message: "요청을 취소했어요.")

  /// 서버가 답한 HTTP 상태예요. 서버에 닿지 못했으면 nil이에요.
  public let status: Int?
  /// 사용자에게 그대로 보여 줄 수 있어요.
  public let message: String

  public init(status: Int?, message: String) {
    self.status = status
    self.message = message
  }

  public var errorDescription: String? {
    message
  }

  /// 사용자에게 보여 줄 까닭이에요. 취소한 것은 알리지 않아서 없어요.
  static func problem(from error: any Error) -> String? {
    error as? ApiError == .cancelled || error is CancellationError ? nil : error.localizedDescription
  }
}

/// 서버에 요청을 보내고 답을 읽어요. 앱을 시작할 때 하나 만들어 HTTP…Api에 넘겨요.
public struct ApiClient: Sendable {
  private let server: URL
  private let session: URLSession

  public init(server: URL, session: URLSession = .shared) {
    self.server = server
    let configuration = session.configuration
    // 이어서 받는 요청이 저마다 연결을 하나씩 차지해서, 보통 요청이 쓸 연결이 모자라지 않게 늘려요.
    configuration.httpMaximumConnectionsPerHost = 100
    self.session = URLSession(
      configuration: configuration,
      delegate: session.delegate,
      delegateQueue: nil,
    )
  }

  func send<Answer: Decodable>(_ request: ApiRequest) async throws(ApiError) -> Answer {
    try await exchange(request) { try Self.decoder.decode(Answer.self, from: $0) }
  }

  func send(_ request: ApiRequest) async throws(ApiError) {
    try await exchange(request) { _ in }
  }

  /// 서버가 이어서 보내는 것을 하나씩 내놓아요. 받는 쪽이 그만두면 연결을 끊고, 연결이 끊기면 던져요.
  func stream<Answer: Decodable & Sendable>(
    _ request: ApiRequest
  ) -> AsyncThrowingStream<Answer, any Error> {
    AsyncThrowingStream { continuation in
      let receiving = Task {
        do {
          try await receive(request) { continuation.yield($0) }
        } catch {
          continuation.finish(throwing: error)
        }
      }
      continuation.onTermination = { _ in receiving.cancel() }
    }
  }

  /// 서식은 OS에 따라 밀리초 아래를 버리거나 반올림해요. .004로 받은 시각이 .003으로 나가지 않게 밀리초에 맞추고
  /// 어느 쪽이든 같은 밀리초가 나올 만큼 더해요.
  static func text(_ date: Date) -> String {
    let milliseconds = (date.timeIntervalSince1970 * 1000).rounded()
    return Date(timeIntervalSince1970: (milliseconds + 0.25) / 1000).formatted(fractional)
  }

  private func exchange<Answer>(
    _ request: ApiRequest,
    read: (Data) throws -> Answer,
  ) async throws(ApiError) -> Answer {
    let sent = try urlRequest(request)
    guard
      let (data, response) = try? await session.data(for: sent),
      let status = (response as? HTTPURLResponse)?.statusCode
    else { throw unreached }
    guard 200..<300 ~= status else { throw refusal(status, data) }
    do {
      return try read(data)
    } catch {
      throw unreadable(request, status, error)
    }
  }

  private func receive<Answer: Decodable>(
    _ request: ApiRequest,
    _ take: (Answer) -> Void,
  ) async throws(ApiError) {
    let sent = try urlRequest(request)
    guard
      let (bytes, response) = try? await session.bytes(for: sent),
      let status = (response as? HTTPURLResponse)?.statusCode
    else { throw unreached }
    guard 200..<300 ~= status else {
      let data = try? await bytes.reduce(into: Data()) { $0.append($1) }
      throw refusal(status, data ?? Data())
    }
    do {
      // bytes.lines는 글 속의 U+2028에서도 줄을 나눠요.
      var line = Data()
      for try await byte in bytes {
        if byte != UInt8(ascii: "\n") {
          line.append(byte)
        } else {
          if line.starts(with: Self.event) {
            try take(Self.decoder.decode(Answer.self, from: line.dropFirst(Self.event.count)))
          }
          line.removeAll()
        }
      }
    } catch let error as DecodingError {
      throw unreadable(request, status, error)
    } catch {
      throw unreached
    }
    throw unreached
  }

  private var unreached: ApiError {
    Task.isCancelled
      ? .cancelled
      : ApiError(status: nil, message: "서버에 닿지 못했어요. 연결을 확인하고 다시 해요.")
  }

  private func refusal(_ status: Int, _ data: Data) -> ApiError {
    let refusal = try? Self.decoder.decode(Refusal.self, from: data)
    let message = refusal?.message ?? "서버가 요청을 처리하지 못했어요. (\(status))"
    return ApiError(status: status, message: message)
  }

  private func unreadable(_ request: ApiRequest, _ status: Int, _ error: any Error) -> ApiError {
    let place = "\(request.method) /\(request.path.joined(separator: "/"))"
    Logger(subsystem: "Api", category: "ApiClient")
      .error("\(place, privacy: .public)의 답을 읽지 못했어요: \(error, privacy: .public)")
    return ApiError(status: status, message: "서버가 보낸 것을 읽지 못했어요.")
  }

  private func urlRequest(_ request: ApiRequest) throws(ApiError) -> URLRequest {
    let unmade = ApiError(status: nil, message: "요청을 만들지 못했어요.")
    let base = server.path(percentEncoded: true)
    let path = request.path.map { "/" + escaped($0) }.joined()
    let query = request.query.compactMap { name, value in value.map { "\(name)=\(escaped($0))" } }
    var components = URLComponents(url: server, resolvingAgainstBaseURL: true)
    components?.percentEncodedPath = (base.hasSuffix("/") ? String(base.dropLast()) : base) + path
    components?.percentEncodedQuery = query.isEmpty ? nil : query.joined(separator: "&")
    guard let url = components?.url else { throw unmade }
    var sent = URLRequest(url: url)
    sent.httpMethod = request.method
    if let body = request.body {
      sent.setValue("application/json", forHTTPHeaderField: "Content-Type")
      guard let encoded = try? Self.encoder.encode(body) else { throw unmade }
      sent.httpBody = encoded
    }
    return sent
  }

  /// URLQueryItem은 +를 그대로 두고, 서버는 그걸 빈칸으로 읽어요.
  private func escaped(_ text: String) -> String {
    text.addingPercentEncoding(withAllowedCharacters: Self.unreserved) ?? ""
  }

  private struct Refusal: Decodable {
    let message: String
  }

  private static let event = Data("data: ".utf8)
  private static let unreserved = CharacterSet.alphanumerics.union(.init(charactersIn: "-._~"))
  private static let fractional = Date.ISO8601FormatStyle(includingFractionalSeconds: true)

  private static let encoder: JSONEncoder = {
    let encoder = JSONEncoder()
    encoder.dateEncodingStrategy = .custom { date, encoder in
      var container = encoder.singleValueContainer()
      try container.encode(text(date))
    }
    return encoder
  }()

  private static let decoder: JSONDecoder = {
    let decoder = JSONDecoder()
    decoder.dateDecodingStrategy = .custom { decoder in
      let text = try decoder.singleValueContainer().decode(String.self)
      // 26보다 앞선 OS는 소수 초가 있는 시각과 없는 시각을 한 서식으로 읽지 못해요.
      return try (try? fractional.parse(text)) ?? Date.ISO8601FormatStyle().parse(text)
    }
    return decoder
  }()
}

struct ApiRequest {
  let method: String
  let path: [String]
  var query: KeyValuePairs<String, String?> = [:]
  var body: (any Encodable & Sendable)?
}
`;

/** 앱의 모델이 화면마다 되풀이하지 않게, 받는 중과 하는 중을 다루는 일을 맡아요. */
export const API_LOAD = String.raw`public import Observation

/// 서버에서 받아 보여 주는 값이에요. 나중에 받기 시작한 답이 먼저 왔으면 늦게 온 옛 답은 버리고, 못 받으면 까닭을 들고 있어요.
@MainActor
@Observable
public final class ApiLoad<Value> {
  /// 아직 받지 못했으면 nil이에요. 여기에 바로 넣으면 그 전에 받기 시작한 답은 버려요.
  public var value: Value? {
    didSet {
      // 비어 있을 때 값을 옵셔널로 이어 고치면 넣은 것이 없어도 불려요.
      guard oldValue != nil || value != nil else { return }
      settledLoad = latestLoad
      problem.text = nil
    }
  }

  /// 못 받은 까닭이에요. ProblemText로 보여 줘요. 다시 받을 때까지는 맞는 말이라 화면을 떠나도 비우지 않아요.
  public let problem = ApiProblem(isClearedOnLeave: false)
  @ObservationIgnored private var latestLoad = 0
  /// 답이 온 것 가운데 가장 나중에 받기 시작한 것이에요.
  @ObservationIgnored private var settledLoad = 0

  public init() {}

  public func load(_ fetch: @MainActor () async throws -> Value) async {
    latestLoad += 1
    let thisLoad = latestLoad
    do {
      let loaded = try await fetch()
      guard thisLoad > settledLoad else { return }
      value = loaded
    } catch {
      guard thisLoad > settledLoad, let reason = ApiError.problem(from: error) else { return }
      problem.text = reason
    }
    settledLoad = thisLoad
  }
}
`;

export const API_LIVE = String.raw`public import Observation

/// 서버가 바뀔 때마다 보내 주는 값이에요. 끊기면 다시 이어 보고, 이어지지 않으면 까닭을 들고 있어요. 서버는 이을 때마다 지금의
/// 것부터 보내서 끊긴 동안 바뀐 것도 빠지지 않아요.
@MainActor
@Observable
public final class ApiLive<Value: Sendable> {
  /// 아직 받지 못했으면 nil이에요.
  public private(set) var value: Value?
  /// 지금 이어져 있지 않은 까닭이에요. ProblemText로 보여 줘요. 다시 받으면 비워요.
  public let problem = ApiProblem(isClearedOnLeave: false)

  public init() {}

  /// 태스크가 취소될 때까지 이어서 받아요. 뷰의 .task에서 불러요. open에는 이어서 보내는 요청을 넘겨요. 서버가 거절하면 다시 잇지
  /// 않아요.
  public func follow(_ open: @MainActor () -> AsyncThrowingStream<Value, any Error>) async {
    while !Task.isCancelled {
      var isConnected = false
      do {
        for try await value in open() {
          self.value = value
          problem.text = nil
          isConnected = true
        }
      } catch {
        if !isConnected {
          problem.text = ApiError.problem(from: error)
        }
        if let status = (error as? ApiError)?.status, 400..<500 ~= status {
          return
        }
      }
      try? await Task.sleep(for: .seconds(1))
    }
  }
}
`;

export const API_ACTION = String.raw`public import Observation

/// 사용자가 시킨 일이에요. 하는 동안 또 시키면 무시하고, 하지 못하면 까닭을 들고 있어요.
@MainActor
@Observable
public final class ApiAction {
  public private(set) var isRunning = false
  /// 하지 못한 까닭이에요. ProblemText로 보여 줘요.
  public let problem = ApiProblem(isClearedOnLeave: true)

  public init() {}

  /// reload에는 화면이 보여 주는 것을 서버에서 다시 받는 메서드를 넘겨요. 하지 못한 까닭은 대개 그사이에 서버의 것이 달라진
  /// 것이라, 해냈든 못 했든 불러요. 해내면 닫히는 화면은 닫은 뒤에 보일 화면의 것을 다시 받게 해요. 다시 받을 것이 없을 때만 nil을
  /// 넘겨요.
  public func run(
    reload: (@MainActor () async -> Void)?,
    _ work: @MainActor () async throws -> Void,
  ) async {
    guard !isRunning else { return }
    isRunning = true
    defer { isRunning = false }
    do {
      try await work()
      problem.text = nil
    } catch {
      problem.text = ApiError.problem(from: error)
    }
    await reload?()
  }
}
`;

export const API_PROBLEM = String.raw`public import Observation

/// 하지 못했거나 받지 못한 까닭이에요. 보여 주고 비우는 일은 ProblemText가 해요.
@MainActor
@Observable
public final class ApiProblem {
  var text: String?
  @ObservationIgnored private let isClearedOnLeave: Bool
  /// 지금 이 까닭을 보여 주는 곳의 수예요.
  @ObservationIgnored private var places = 0

  init(isClearedOnLeave: Bool) {
    self.isClearedOnLeave = isClearedOnLeave
  }

  func appear() {
    places += 1
  }

  /// 화면의 갈래가 바뀌면 옛 갈래가 사라진 바로 뒤에 새 갈래가 같은 까닭을 보여 줘요. 그래서 조금 뒤에도 보여 주는 곳이 없을 때만 비워요.
  func disappear() {
    places -= 1
    let seen = text
    Task {
      if isClearedOnLeave, places == 0, text == seen {
        text = nil
      }
    }
  }
}
`;

export const PROBLEM_TEXT = String.raw`public import SwiftUI

/// 넘긴 것 가운데 앞에서부터 처음 있는 까닭을 보여 줘요. 없으면 자리도 차지하지 않아요. 화면을 떠나면 하지 못한 까닭을 비워서, 돌아왔을 때
/// 옛 까닭이 보이지 않아요. List의 줄로 두면 굴려서 안 보일 때도 비워지니 목록 밖에 둬요.
public struct ProblemText: View {
  private let problems: [ApiProblem]

  public init(_ problems: ApiProblem...) {
    self.problems = problems
  }

  public var body: some View {
    if let text = problems.lazy.compactMap(\.text).first {
      Text(text)
        .foregroundStyle(.red)
        .onAppear {
          for problem in problems {
            problem.appear()
          }
        }
        .onDisappear {
          for problem in problems {
            problem.disappear()
          }
        }
    }
  }
}
`;
