import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { RequestRecordResponse } from '../interfaces/request-record-response.interface.js';

export class RequestRecordDto implements Pick<RequestRecordResponse, keyof RequestRecordDto> {
  @ApiProperty() name!: string;
  @ApiProperty({ type: [String], description: '결정할 때 맡고 있던 역할의 이름이에요.' }) roles!: string[];
  @ApiProperty({ description: '무엇을 했는지예요.' }) deed!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
  @ApiPropertyOptional({ description: '답한 물음이에요.' }) question?: string;
  @ApiPropertyOptional({ description: '물음에 정한 답이나 돌려보내면서 적은 까닭이에요.' }) note?: string;
  @ApiPropertyOptional({ description: '지금은 따르지 않는 결정이면 그 까닭이에요.' }) outdated?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: Covers<RequestRecordDto, RequestRecordResponse> = true;
