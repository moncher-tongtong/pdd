import { homedir } from 'node:os';
import { basename, join } from 'node:path';

/** 앱 저장소 하나와 그 데이터를 두는 폴더예요. 데이터는 앱 폴더를 지워도 남고 스캐너와 Xcode가 함께 읽지 않게 밖에 둬요. */
export class Place {
  constructor(
    readonly folder: string,
    readonly data: string,
  ) {}
}

/** 명령을 부른 폴더예요. */
export const here = (): Place => new Place(process.cwd(), join(homedir(), '.pdd', basename(process.cwd())));
