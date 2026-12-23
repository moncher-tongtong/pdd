import ProjectDescription

let tuist: Tuist = .init(project: .tuist(compatibleXcodeVersions: .list([
  .upToNextMajor("26.6"),
  .upToNextMajor("27.2"),
])))
