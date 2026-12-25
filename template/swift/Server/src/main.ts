import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { connect, migrate } from './core/database.ts';

const { PORT = '8787', DATABASE_URL } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL에 Postgres의 주소가 있어야 해요.');

const database = connect(DATABASE_URL);
await migrate(database);
const app = createApp({ database, now: () => new Date() });
serve({ fetch: app.fetch, port: Number(PORT) }, ({ port }) => {
  console.info(`http://127.0.0.1:${port}`);
});
