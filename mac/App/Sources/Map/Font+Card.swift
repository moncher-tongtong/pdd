import SwiftUI

/// 판 위의 글자예요. 카드의 크기는 서버가 이 크기에 맞춰 정해서, OS나 글자 크기 설정을 따라 커지면 잘려요. 크게 보려면 판을 키워요.
extension Font {
  static let card = system(size: 13)
  static let cardState = system(size: 12)
  static let cardNote = system(size: 11)
}
