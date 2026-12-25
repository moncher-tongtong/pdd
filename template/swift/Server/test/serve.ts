import { startPostgres } from './postgres.ts';

/** `mise run serve`가 돌려요. 데이터는 `.build`에 남아서 다시 띄워도 그대로예요. `mise run qa`는 메모리에만 둬요. */
const { DATABASE_FOLDER = '../.build/server-db' } = process.env;
process.env['DATABASE_URL'] = await startPostgres(DATABASE_FOLDER);
await import('../src/main.ts');
