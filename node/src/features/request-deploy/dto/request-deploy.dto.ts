import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { RequestDeployResponse } from '../interfaces/request-deploy-response.interface.js';

export class DeployFormDto {
  @ApiProperty({ description: '확인을 통과하면 사람의 승인을 기다리지 않고 배포해요.' }) deployNow!: boolean;
}

export class RequestDeployDto
  extends DeployFormDto
  implements Pick<RequestDeployResponse, keyof RequestDeployDto>
{
  @ApiPropertyOptional({ description: '지금 내가 바꿀 수 없는 까닭이에요.' }) blocked?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: Covers<RequestDeployDto, RequestDeployResponse> = true;
