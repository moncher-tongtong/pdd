/**
 * 프로젝트마다 따로 둔 데이터예요. 운영자는 고객이 적은 것을 볼 수 없어서 닫고 지우는 것만 해요.
 *
 * 닫은 뒤에 다시 열리지 않게, 멈춘 조직의 프로젝트에만 써요.
 */
export abstract class ProjectData {
  /** 하던 일을 서버를 끌 때처럼 그쳐요. 조직을 되살리면 만들던 것부터 이어 가요. */
  abstract close(project: string): Promise<void>;
  /** 닫고 파일을 모두 지워요. 이미 지운 것이면 그대로 마쳐요. */
  abstract erase(project: string): Promise<void>;
}
