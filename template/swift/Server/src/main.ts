import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { openDatabase } from './core/database.ts';

const { PORT = '8787', DATABASE = '../.build/server.db' } = process.env;

const app = createApp({
  database: openDatabase(DATABASE),
  now: () => new Date(),
});
serve({ fetch: app.fetch, port: Number(PORT) }, ({ port }) => {
  console.info(`http://127.0.0.1:${port}`);
});
