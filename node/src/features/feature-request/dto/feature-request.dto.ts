import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { FeatureRequest } from '../entities/feature-request.entity.js';

export class FeatureRequestDto implements Pick<FeatureRequest, keyof FeatureRequestDto> {
  @ApiProperty({ description: '아이디어의 id와 같아요.' }) id!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ description: '아이디어와 컨펌한 정리, 올린 사람이 남긴 의견이에요.' }) idea!: string;
  @ApiPropertyOptional({ description: '참고할 Figma 화면의 주소예요.' }) figma?: string;
  @ApiProperty({ description: '확인을 통과하면 사람의 승인을 기다리지 않고 배포해요.' }) deployNow!: boolean;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: Covers<FeatureRequestDto, FeatureRequest> = true;
