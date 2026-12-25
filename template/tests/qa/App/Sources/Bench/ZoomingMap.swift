import MapKit
import SwiftUI

struct ZoomingMap: View {
  @State private var picked: MapFeature?
  private let gate: CLLocationCoordinate2D = .init(latitude: 37.5658, longitude: 126.9770)
  @State private var camera: MapCameraPosition = .region(MKCoordinateRegion(
    center: CLLocationCoordinate2D(latitude: 37.5658, longitude: 126.9770),
    span: MKCoordinateSpan(latitudeDelta: 0.02, longitudeDelta: 0.02),
  ))

  var body: some View {
    Map(position: $camera, selection: $picked) {
      Marker("약속한 곳", coordinate: gate)
      Annotation(
        "그린 곳",
        coordinate: CLLocationCoordinate2D(latitude: 37.5690, longitude: 126.9770),
      ) {
        Text("그림")
      }
    }
    .accessibilityIdentifier("지도")
    .safeAreaInset(edge: .bottom) { Text("고른 곳 \(picked?.title ?? "없음")") }
    .navigationTitle("지도")
  }
}
