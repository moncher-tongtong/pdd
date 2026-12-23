const LOOPBACK_ADDRESSES = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

/** 서버를 띄운 컴퓨터에서 이은 소켓이에요. 부르는 쪽이 적는 머리글과 달리 꾸밀 수 없어요. */
export const isLoopback = ({ remoteAddress }: { remoteAddress?: string }): boolean =>
  LOOPBACK_ADDRESSES.includes(remoteAddress ?? '');
