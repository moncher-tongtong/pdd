import { homedir } from 'node:os';
import { join } from 'node:path';

/** 프로젝트 하나의 앱 저장소와, 그 데이터를 두는 폴더예요. 데이터는 앱 폴더를 지워도 남고 스캐너와 Xcode가 함께 읽지 않게 밖에 둬요. */
export class Place {
  constructor(
    readonly id: string,
    readonly folder: string,
    readonly data: string,
  ) {}
}

/** 서버가 맡은 모든 프로젝트의 데이터를 두는 폴더예요. */
export class Root {
  constructor(readonly path: string) {}
}

export const home = (): Root => new Root(process.env.PDD_HOME ?? join(homedir(), '.pdd'));
