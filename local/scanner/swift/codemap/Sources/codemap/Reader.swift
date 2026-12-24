import SwiftParser

/// Swift 소스를 읽어 ``Structure``를 만들어요.
enum Reader {
  /// - Parameters:
  ///   - sources: 구조를 읽을 제품 코드를 파일 경로와 내용으로 받아요.
  ///   - tests: 테스트를 찾을 테스트 코드예요. `.spec.ts`는 vitest로 읽어요.
  static func structure(
    sources: [(path: String, text: String)],
    tests: [(path: String, text: String)],
  ) -> Structure {
    let product = TypeCollector()
    var signals = [String: [Structure.Signal]]()
    var uses = [String: [(name: String, place: Structure.Place)]]()
    for source in sources {
      let tree = Parser.parse(source: source.text)
      product.walk(tree)
      let collector = SignalCollector(path: source.path, tree: tree)
      collector.walk(tree)
      signals.merge(collector.cases, uniquingKeysWith: +)
      uses.merge(collector.uses, uniquingKeysWith: +)
    }
    let checks = TypeCollector()
    var specs = [String]()
    for source in tests {
      if source.path.hasSuffix(".spec.ts") {
        specs += SpecReader.tests(in: source.text)
      } else {
        checks.walk(Parser.parse(source: source.text))
      }
    }
    let facts = Facts(types: product.order.compactMap { product.types[$0] })
    let derived = Deriver(facts).derive()
    let used = { (type: String) in
      (signals[type] ?? []).map { signal in
        var signal = signal
        signal.uses = (uses[type] ?? []).filter { $0.name == signal.name }.map(\.place)
        return signal
      }
    }
    return Structure(
      nodes: derived.nodes,
      links: derived.links,
      tests: checks.tests + specs,
      flags: used(Structure.flagType),
      events: used(Structure.eventType),
    )
  }
}
