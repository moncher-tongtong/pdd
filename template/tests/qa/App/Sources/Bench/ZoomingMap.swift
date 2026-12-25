import MapKit
import SwiftUI

struct ZoomingMap: View {
  @State private var camera: MapCameraPosition = .region(MKCoordinateRegion(
    center: CLLocationCoordinate2D(latitude: 37.5, longitude: 127),
    span: MKCoordinateSpan(latitudeDelta: 0.1, longitudeDelta: 0.1),
  ))

  var body: some View {
    Map(position: $camera)
      .accessibilityIdentifier("지도")
      .navigationTitle("지도")
  }
}
