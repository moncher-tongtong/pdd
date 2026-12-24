import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { homedir, hostname } from 'node:os';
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
  /** 서버를 띄운 사람임을 보이는 열쇠예요. 띄울 때마다 새로 만들고, 이 폴더의 주인만 읽는 파일에 적어 둬요. */
  readonly key = randomBytes(24).toString('base64url');

  /** 시스템 설정에 적은 이 컴퓨터의 이름이에요. macOS의 `hostname`은 한글과 띄어쓰기를 다른 글자로 바꿔요. */
  readonly computer =
    spawnSync('scutil', ['--get', 'ComputerName'], { encoding: 'utf8' }).stdout?.trim() ||
    hostname().replace(/\.local$/, '');

  constructor(readonly path: string) {}
}

export const home = (): Root => new Root(process.env.PDD_HOME ?? join(homedir(), '.pdd'));
