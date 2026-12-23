import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BUILD_STATES } from '../constants/request-build.constant.js';
import type { BuildState } from '../entities/request-build.entity.js';
import type { RequestBuildResponse } from '../interfaces/request-build-response.interface.js';

export class RequestBuildDto implements Pick<RequestBuildResponse, keyof RequestBuildDto> {
  @ApiProperty({ enum: BUILD_STATES, enumName: 'BuildState' }) state!: BuildState;
  @ApiPropertyOptional({ description: '만드는 동안 에이전트가 마지막으로 한 말이에요.' }) doing?: string;
  @ApiPropertyOptional({ description: '만들지 못한 까닭이에요.' }) problem?: string;
  @ApiPropertyOptional({ description: '만든 것이 있는 앱 저장소의 브랜치예요.' }) branch?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: Covers<RequestBuildDto, RequestBuildResponse> = true;
