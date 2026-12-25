import { startPostgres } from './postgres.ts';

/** `mise run serve`가 돌려요. 데이터는 `.build`에 남아서 다시 띄워도 그대로예요. */
process.env['DATABASE_URL'] = await startPostgres('../.build/server-db');
await import('../src/main.ts');
