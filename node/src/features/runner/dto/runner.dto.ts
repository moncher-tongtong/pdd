import { ApiProperty } from '@nestjs/swagger';
import type { RunnerPassResponse } from '../interfaces/runner-response.interface.js';

export class RunnerFormDto {
  @ApiProperty({ description: '사람이 알아보는 Mac의 이름이에요.' }) name!: string;
}

export class RunnerPassDto implements RunnerPassResponse {
  @ApiProperty({
    description:
      '이 Mac의 PDD가 서버에 할 일을 물을 때 쓰는 열쇠예요. 다시 받거나 로그아웃하면 앞의 것은 쓸 수 없어요.',
  })
  token!: string;
}

export class NewProjectFormDto {
  @ApiProperty({ description: '내가 구성원인 워크스페이스의 id예요.' }) workspace!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ description: '이 프로젝트의 일을 할 내 Mac의 id예요.' }) runner!: string;
}

export class ProjectRunnerFormDto {
  @ApiProperty({ description: '이 프로젝트의 일을 할 내 Mac의 id예요.' }) runner!: string;
}
