import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NamedMapPlaceDto, MapPlaceDto } from '../../product-definition/dto/product-definition.dto.js';
import { PRD_STAGES } from '../../task/constants/task.constant.js';
import type { PrdStage } from '../../task/entities/task.entity.js';
import type { DirectWork } from '../entities/request-intake.entity.js';
import type { DirectWorkResponse } from '../interfaces/request-intake-response.interface.js';

export class DirectWorkFormDto implements Pick<DirectWork, keyof DirectWorkFormDto> {
  @ApiProperty() label!: string;
  @ApiProperty({ description: '무엇을 할지예요.' }) body!: string;
  @ApiPropertyOptional({ description: '참고할 Figma 화면의 주소예요.' }) figma?: string;
  @ApiPropertyOptional({ type: MapPlaceDto, description: '맵에서 고르고 적었으면 그 자리예요.' })
  place?: MapPlaceDto;
}

export class DirectWorkDto implements Pick<DirectWorkResponse, keyof DirectWorkDto> {
  @ApiProperty({ description: 'PRD를 쓰는 요청의 id예요.' }) id!: string;
  @ApiProperty() label!: string;
  @ApiPropertyOptional({ type: NamedMapPlaceDto }) place?: NamedMapPlaceDto;
  @ApiProperty({ enum: PRD_STAGES, enumName: 'PrdStage' }) stage!: PrdStage;
  @ApiProperty({ description: '내가 시작했는지예요.' }) mine!: boolean;
  @ApiProperty({ description: '내가 참여하고 있는지예요.' }) joined!: boolean;
  @ApiProperty({ type: [String] }) participants!: string[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [Covers<DirectWorkFormDto, DirectWork>, Covers<DirectWorkDto, DirectWorkResponse>] = [
  true,
  true,
];
