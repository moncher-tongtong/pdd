import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NamedMapPlaceDto } from '../../product-definition/dto/product-definition.dto.js';
import type { FeatureRequest } from '../entities/feature-request.entity.js';

export class FeatureRequestDto implements Pick<FeatureRequest, keyof FeatureRequestDto> {
  @ApiProperty({ description: '아이디어에서 나왔으면 그 id와 같아요.' }) id!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ description: '처음 적은 말이에요.' }) idea!: string;
  @ApiProperty({ description: '아이디어 없이 바로 시작했는지예요.' }) direct!: boolean;
  @ApiProperty({ description: '시작한 사람의 id예요.' }) author!: string;
  @ApiProperty({ type: [String], description: 'PRD를 확정하는 사람의 id예요.' }) participants!: string[];
  @ApiPropertyOptional({ type: NamedMapPlaceDto, description: '바로 시작하면서 맵에서 고른 자리예요.' })
  place?: NamedMapPlaceDto;
  @ApiPropertyOptional({ description: '참고할 Figma 화면의 주소예요.' }) figma?: string;
  @ApiProperty({ description: '확인을 통과하면 사람의 승인을 기다리지 않고 배포해요.' }) deployNow!: boolean;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: Covers<FeatureRequestDto, FeatureRequest> = true;
