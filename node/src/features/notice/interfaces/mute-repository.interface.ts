/** 이 프로젝트의 알림을 끈 사람이에요. */
export abstract class MuteRepository {
  abstract has(member: string): boolean;
  /** 껐던 알림을 다시 켠 때예요. */
  abstract removedAt(member: string): number | undefined;
  abstract add(member: string): void;
  abstract remove(member: string): void;
}
