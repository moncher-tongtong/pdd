#!/usr/bin/env node
import { check } from './cli/check.js';
import { client } from './cli/client.js';
import { compatible } from './cli/compatible.js';
import { crash } from './cli/crash.js';
import { docs } from './cli/docs.js';
import { init } from './cli/init.js';
import { openapi } from './cli/openapi.js';
import { qa } from './cli/qa.js';
import { untested } from './cli/untested.js';
import { usage } from './cli/usage.js';

const commands: Record<string, (args: string[]) => Promise<number>> = {
  init,
  check,
  openapi,
  client,
  compatible,
  docs,
  untested,
  qa,
  crash,
};

async function run(name: string, args: string[]): Promise<number> {
  if (!Object.hasOwn(commands, name)) return usage();
  try {
    return await commands[name](args);
  } catch (error) {
    if (!(error as NodeJS.ErrnoException).code?.startsWith('ERR_PARSE_ARGS_')) throw error;
    return usage((error as Error).message);
  }
}

const [name = '', ...args] = process.argv.slice(2);
process.exitCode = await run(name, args);
