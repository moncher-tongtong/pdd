/** 프로젝트 하나와, 그 데이터를 두는 폴더예요. */
export class Place {
  constructor(
    readonly id: string,
    readonly organization: string,
    readonly data: string,
  ) {}
}
