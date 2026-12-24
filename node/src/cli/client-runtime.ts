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
    self.session = session
  }

  func send<Answer: Decodable>(_ request: ApiRequest) async throws(ApiError) -> Answer {
    try await exchange(request) { try Self.decoder.decode(Answer.self, from: $0) }
  }

  func send(_ request: ApiRequest) async throws(ApiError) {
    try await exchange(request) { _ in }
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
    guard let sent = try? urlRequest(request) else {
      throw ApiError(status: nil, message: "요청을 만들지 못했어요.")
    }
    guard
      let (data, response) = try? await session.data(for: sent),
      let status = (response as? HTTPURLResponse)?.statusCode
    else {
      guard !Task.isCancelled else { throw .cancelled }
      throw ApiError(status: nil, message: "서버에 닿지 못했어요. 연결을 확인하고 다시 해요.")
    }
    guard 200..<300 ~= status else {
      let refusal = try? Self.decoder.decode(Refusal.self, from: data)
      let message = refusal?.message ?? "서버가 요청을 처리하지 못했어요. (\(status))"
      throw ApiError(status: status, message: message)
    }
    do {
      return try read(data)
    } catch {
      let place = "\(request.method) /\(request.path.joined(separator: "/"))"
      Logger(subsystem: "Api", category: "ApiClient")
        .error("\(place, privacy: .public)의 답을 읽지 못했어요: \(error, privacy: .public)")
      throw ApiError(status: status, message: "서버가 보낸 것을 읽지 못했어요.")
    }
  }

  private func urlRequest(_ request: ApiRequest) throws -> URLRequest? {
    let base = server.path(percentEncoded: true)
    let path = request.path.map { "/" + escaped($0) }.joined()
    let query = request.query.compactMap { name, value in value.map { "\(name)=\(escaped($0))" } }
    var components = URLComponents(url: server, resolvingAgainstBaseURL: true)
    components?.percentEncodedPath = (base.hasSuffix("/") ? String(base.dropLast()) : base) + path
    components?.percentEncodedQuery = query.isEmpty ? nil : query.joined(separator: "&")
    guard let url = components?.url else { return nil }
    var sent = URLRequest(url: url)
    sent.httpMethod = request.method
    if let body = request.body {
      sent.setValue("application/json", forHTTPHeaderField: "Content-Type")
      sent.httpBody = try Self.encoder.encode(body)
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
      problem = nil
    }
  }

  /// 못 받은 까닭이에요. 사용자에게 그대로 보여 줄 수 있어요.
  public private(set) var problem: String?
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
      problem = reason
    }
    settledLoad = thisLoad
  }
}
`;

export const API_ACTION = String.raw`public import Observation

/// 사용자가 시킨 일이에요. 하는 동안 또 시키면 무시하고, 하지 못하면 까닭을 들고 있어요.
@MainActor
@Observable
public final class ApiAction {
  public private(set) var isRunning = false
  /// 하지 못한 까닭이에요. 사용자에게 그대로 보여 줄 수 있어요. 화면을 떠날 때 비워요.
  public var problem: String?

  public init() {}

  public func run(_ work: @MainActor () async throws -> Void) async {
    guard !isRunning else { return }
    isRunning = true
    defer { isRunning = false }
    do {
      try await work()
      problem = nil
    } catch {
      problem = ApiError.problem(from: error)
    }
  }
}
`;
