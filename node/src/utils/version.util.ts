/** 점으로 나눈 숫자를 앞에서부터 견줘요. 앱의 `1.0`처럼 뒤를 적지 않은 판은 그 자리를 0으로 봐요. */
export function isOlder(version: string, than: string): boolean {
  const [own, other] = [version, than].map((written) => written.split('.').map(Number));
  const at = other.findIndex((part, index) => part !== (own[index] ?? 0));
  return at >= 0 && (own[at] ?? 0) < other[at];
}
