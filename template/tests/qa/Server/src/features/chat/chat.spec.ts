import { describe, expect, it } from 'vitest';
import { started } from '../../../test/client.ts';

describe('ChatServerTests', () => {
  it('누가 말하면 보고 있던 사람에게 바로 보내요', async () => {
    const call = started();
    const messages = await call.live('/messages');
    expect(await messages.next()).toEqual([]);
    await call('POST', '/messages', { text: '안녕' });
    expect(await messages.next()).toEqual([{ id: 1, text: '안녕' }]);
  });
});
