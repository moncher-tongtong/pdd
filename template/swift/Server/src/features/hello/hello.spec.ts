import { describe, expect, it } from 'vitest';
import { started } from '../../../test/client.ts';

describe('HelloServerTests', () => {
  it('인사할 때마다 몇 번째 인사인지 알려 줘요', async () => {
    const call = started();
    await call('POST', '/hello');
    expect(await call('POST', '/hello')).toEqual({
      status: 200,
      body: { text: 'Hello!', count: 2 },
    });
  });
});
