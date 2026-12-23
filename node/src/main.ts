#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { check } from './cli/check.js';
import { init } from './cli/init.js';
import { invite } from './cli/invite.js';
import { pinnedMain } from './cli/local.js';
import { openapi } from './cli/openapi.js';
import { serve } from './cli/serve.js';
import { start } from './cli/start.js';
import { usage } from './cli/usage.js';

const commands: Record<string, (args: string[]) => Promise<number>> = {
  init,
  start,
  serve,
  check,
  invite,
  openapi,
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
const pinned = pinnedMain(name);
process.exitCode = pinned
  ? (spawnSync(process.execPath, [pinned, name, ...args], { stdio: 'inherit' }).status ?? 1)
  : await run(name, args);
