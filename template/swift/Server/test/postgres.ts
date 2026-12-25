import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

/**
 * 배포한 서버가 쓰는 것과 같은 버전의 Postgres를 이 프로세스 안에 띄우고 주소를 돌려줘요.
 * `folder`를 넘기지 않으면 메모리에만 둬요.
 */
export async function startPostgres(folder?: string): Promise<string> {
  const db = await PGlite.create(folder);
  const server = new PGLiteSocketServer({ db, port: 0, maxConnections: 20 });
  await server.start();
  return `postgres://postgres@${server.getServerConn()}/postgres`;
}
