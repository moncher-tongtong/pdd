import { ApiProperty } from '@nestjs/swagger';
import { NOTICE_KINDS } from '../constants/notice.constant.js';
import type { Notice, NoticeKind } from '../entities/notice.entity.js';

export class NoticeDto implements Pick<Notice, keyof NoticeDto> {
  @ApiProperty({ description: '같은 일이면 다시 물어도 같아요.' }) id!: string;
  @ApiProperty({ enum: NOTICE_KINDS, enumName: 'NoticeKind' }) kind!: NoticeKind;
  @ApiProperty() requestId!: string;
  @ApiProperty({ description: '요청의 이름이에요.' }) label!: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: Covers<NoticeDto, Notice> = true;
