import { DatabaseError } from 'pg';
import { describe, expect, it } from 'vitest';
import { transaction } from '../src/core/database.ts';
import { emptied } from './client.ts';

describe('DatabaseServerTests', () => {
  it('하다가 던지면 쓴 것을 모두 되돌려요', async () => {
    const database = await emptied();
    await expect(
      transaction(database, async (client) => {
        await client.query('CREATE TABLE kept (id integer)');
        throw new Error('그만해요');
      }),
    ).rejects.toThrow('그만해요');
    expect((await database.query(`SELECT to_regclass('kept') AS kept`)).rows).toEqual([
      { kept: null },
    ]);
  });

  it('다른 요청과 부딪히면 처음부터 다시 돌리고, 다른 까닭이면 바로 던져요', async () => {
    const database = await emptied();
    const failing = (code: string, times: number): { runs: number; result: Promise<string> } => {
      const tried = { runs: 0, result: Promise.resolve('') };
      tried.result = transaction(database, async (client) => {
        tried.runs += 1;
        if (tried.runs <= times)
          await client.query(`DO $$ BEGIN RAISE EXCEPTION USING ERRCODE = '${code}'; END $$`);
        return '했어요';
      });
      return tried;
    };
    const collided = failing('40001', 2);
    expect([await collided.result, collided.runs]).toEqual(['했어요', 3]);
    const refused = failing('23505', 1);
    await expect(refused.result).rejects.toBeInstanceOf(DatabaseError);
    expect(refused.runs).toBe(1);
  });
});
