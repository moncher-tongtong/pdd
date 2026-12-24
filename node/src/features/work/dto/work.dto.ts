import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WORK_KINDS } from '../constants/work.constant.js';
import type { Work, WorkKind } from '../entities/work.entity.js';

export class WorkDto implements Pick<Work, keyof WorkDto> {
  @ApiProperty({ enum: WORK_KINDS, enumName: 'WorkKind' }) kind!: WorkKind;
  @ApiProperty({ description: '아이디어나 요청의 id예요. 배포는 함께 나가는 첫 요청의 것이에요.' })
  id!: string;
  @ApiProperty({ description: '아이디어나 요청의 이름이나, 배포하는 버전이에요.' }) label!: string;
  @ApiProperty({ description: '무엇을 하고 있는지 그대로 보여 줄 말이에요.' }) doing!: string;
  @ApiPropertyOptional({ description: '1970년부터 센 초예요. 차례를 기다리면 없어요.' }) startedAt?: number;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: Covers<WorkDto, Work> = true;
