import PDDApi

extension Feed where Value == RequestBuild {
  static func build(of id: Request.ID, on server: Server) -> Self {
    Self([.build, .prd, .task]) {
      try await server.client.getBuild(path: .init(id: id)).ok.body.json
    }
  }
}
