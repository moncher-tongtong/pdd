import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AGENTS } from '../constants/agent.constant.js';
import type { AgentId } from '../entities/agent.entity.js';
import type { AgentResponse, AgentStatus } from '../interfaces/agent-response.interface.js';

export class AgentFormDto {
  @ApiProperty({ enum: AGENTS, enumName: 'AgentId' }) agent!: AgentId;
}

export class AgentStatusDto implements Pick<AgentStatus, keyof AgentStatusDto> {
  @ApiProperty({ enum: AGENTS, enumName: 'AgentId' }) id!: AgentId;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ description: '깔지 않았거나 로그인하지 않아서 지금 고를 수 없는 까닭이에요.' })
  blocked?: string;
}

export class AgentDto implements Pick<AgentResponse, keyof AgentDto> {
  @ApiProperty({ enum: AGENTS, enumName: 'AgentId' }) chosen!: AgentId;
  @ApiProperty({ type: [AgentStatusDto] }) agents!: AgentStatusDto[];
  @ApiPropertyOptional({ description: '내가 에이전트를 고를 수 없는 까닭이에요.' }) locked?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [Covers<AgentStatusDto, AgentStatus>, Covers<AgentDto, AgentResponse>] = [true, true];
