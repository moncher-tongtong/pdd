import { createApp } from './app.ts';
import { openDatabase } from './core/database.ts';

const app = createApp({
  database: openDatabase(':memory:'),
  now: () => new Date(),
});
const info = { title: 'server', version: '1' };
process.stdout.write(JSON.stringify(app.getOpenAPI31Document({ openapi: '3.1.0', info })));
