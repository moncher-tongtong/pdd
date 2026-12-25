import CoreLocation
import Observation

@MainActor
@Observable
final class LivePlace: NSObject, @MainActor CLLocationManagerDelegate {
  private(set) var text = "모름"
  @ObservationIgnored private let manager: CLLocationManager = .init()

  override init() {
    super.init()
    manager.delegate = self
  }

  func ask() {
    manager.requestWhenInUseAuthorization()
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    switch manager.authorizationStatus {
    case .authorizedWhenInUse: manager.startUpdatingLocation()
    case .denied: text = "거절"
    default: break
    }
  }

  func locationManager(_: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    guard let here = locations.last?.coordinate else { return }
    let digits = FloatingPointFormatStyle<Double>().precision(.fractionLength(2))
    text = "\(here.latitude.formatted(digits)) \(here.longitude.formatted(digits))"
  }

  func locationManager(_: CLLocationManager, didFailWithError _: any Error) {
    text = "못 찾음"
  }
}
