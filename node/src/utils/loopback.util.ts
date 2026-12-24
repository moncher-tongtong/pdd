const LOOPBACK_NAMES = ['localhost', '127.0.0.1', '[::1]'];
const LOOPBACK_ADDRESSES = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

/** 서버를 띄운 컴퓨터에서 이은 소켓이에요. 부르는 쪽이 적는 머리글과 달리 꾸밀 수 없어요. */
export const isLoopback = ({ remoteAddress }: { remoteAddress?: string }): boolean =>
  LOOPBACK_ADDRESSES.includes(remoteAddress ?? '');

/**
 * 서버를 띄운 컴퓨터에서 부른 것이에요.
 *
 * Host는 부르는 쪽이 적는 값이라 그것만 믿지 않아요. 자기 도메인을 이 컴퓨터로 돌려 부르는 웹사이트를 막는 데 써요.
 */
export const isLocal = ({
  headers,
  socket,
}: {
  headers: { host?: string };
  socket: { remoteAddress?: string };
}): boolean =>
  LOOPBACK_NAMES.includes(URL.parse(`http://${headers.host}`)?.hostname ?? '') && isLoopback(socket);
