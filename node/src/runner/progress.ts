import type { CallReport } from './runner.contract.js';

const TOO_LARGE = '한 일의 결과가 너무 커서 서버가 받지 못했어요.';

/** 시킨 일 하나에서 서버가 아직 받지 못한 진행과 답이에요. */
export class Progress {
  /** 서버가 받은 진행의 수예요. */
  private from = 0;
  private told: unknown[] = [];
  private end?: CallReport['end'];
  /** `told` 가운데 보내 봐서 서버가 받았을지도 모르는 것의 수예요. 다시 보낼 때 달라지면 안 돼요. */
  private sent = 0;
  /** 한 번에 보낼 진행의 수예요. 너무 커서 받지 않으면 줄여 가며 나눠 보내요. */
  private most = Infinity;
  private wake = (): void => {};

  /** `replaces`면 새로 알리는 것에 앞서 알린 것이 모두 들어 있어서 마지막 것만 보내요. */
  constructor(private readonly replaces: boolean) {}

  tell(told: unknown): void {
    if (this.replaces && this.told.length > this.sent) this.told.pop();
    this.told.push(told);
    this.wake();
  }

  finish(end: NonNullable<CallReport['end']>): void {
    this.end = end;
    this.wake();
  }

  /** 보낼 것이 생길 때까지 기다렸다가 돌려줘요. */
  async next(): Promise<CallReport> {
    if (!this.told.length && !this.end) await new Promise<void>((resolve) => (this.wake = resolve));
    const told = this.told.slice(0, this.most);
    this.sent = Math.max(this.sent, told.length);
    return { from: this.from, told, end: this.most === Infinity ? this.end : undefined };
  }

  received({ told }: CallReport): void {
    this.from += told.length;
    this.forget(told.length);
  }

  /** 너무 커서 받지 않으면 나눠 보내요. 하나만 보내도 받지 않는 것이 진행이면 빼고, 답이면 까닭으로 바꿔요. */
  refused({ told, end }: CallReport): void {
    if (!told.length) this.end = { problem: TOO_LARGE };
    else if (told.length === 1 && !end) this.forget(1);
    else this.most = Math.ceil(told.length / 2);
  }

  private forget(count: number): void {
    this.told.splice(0, count);
    this.sent -= count;
    this.most = Infinity;
  }
}
