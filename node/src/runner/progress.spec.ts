import { Progress } from './progress.js';
import type { CallReport } from './runner.contract.js';

describe('서버에 알릴 진행과 답', () => {
  it('처음부터 다시 쓰는 글은 보내는 사이에 쓴 것 가운데 마지막만 보내요', async () => {
    const progress = new Progress(true);
    progress.tell('네');
    const first = await progress.next();
    for (const told of ['네,', '네, 언제', '네, 언제요?']) progress.tell(told);
    expect(first).toEqual({ from: 0, told: ['네'] });
    progress.received(first);
    expect(await progress.next()).toEqual({ from: 1, told: ['네, 언제요?'] });
  });

  it('서버가 받았는지 모르는 것은 그대로 다시 보내고 새 것을 뒤에 이어요', async () => {
    const progress = new Progress(true);
    progress.tell('네');
    await progress.next();
    progress.tell('네,');
    progress.tell('네, 언제요?');
    progress.finish({ answer: null });
    expect(await progress.next()).toEqual({
      from: 0,
      told: ['네', '네, 언제요?'],
      end: { answer: null },
    });
  });

  it('너무 커서 받지 않으면 나눠 보내고, 혼자서도 큰 진행만 빼고, 혼자서도 큰 답은 까닭으로 바꿔요', async () => {
    const progress = new Progress(false);
    for (const told of ['하나', '아주 큰 파일', '둘', '셋']) progress.tell(told);
    progress.finish({ answer: '아주 큰 답' });
    const known: unknown[] = [];
    let end: CallReport['end'];
    while (!end) {
      const report = await progress.next();
      const body = JSON.stringify(report);
      if (body.includes('아주 큰') || report.told.length > 2) {
        progress.refused(report);
        continue;
      }
      expect(report.from).toBe(known.length);
      known.push(...report.told);
      progress.received(report);
      ({ end } = report);
    }
    expect(known).toEqual(['하나', '둘', '셋']);
    expect(end).toEqual({ problem: '한 일의 결과가 너무 커서 서버가 받지 못했어요.' });
  });

  it('서버가 받고도 답하지 못한 것이 있으면, 뒤에 난 큰 진행을 빼도 그 뒤의 것이 묻히지 않아요', async () => {
    const progress = new Progress(false);
    progress.tell('하나');
    await progress.next();
    progress.tell('아주 큰 파일');
    progress.refused(await progress.next());
    const again = await progress.next();
    expect(again).toEqual({ from: 0, told: ['하나'] });
    progress.received(again);
    progress.refused(await progress.next());
    progress.tell('둘');
    expect(await progress.next()).toEqual({ from: 1, told: ['둘'] });
  });
});
