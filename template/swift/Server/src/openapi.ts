import { createApp } from './app.ts';
import { connect } from './core/database.ts';

// 규격만 읽어서 데이터베이스에는 잇지 않아요.
const app = createApp({ database: connect('postgres://127.0.0.1'), now: () => new Date() });
const info = { title: 'server', version: '1' };
process.stdout.write(JSON.stringify(app.getOpenAPI31Document({ openapi: '3.1.0', info })));
