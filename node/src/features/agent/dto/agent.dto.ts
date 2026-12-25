import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AGENTS, EFFORTS, JOBS } from '../constants/agent.constant.js';
import type { AgentChoice, AgentId, AgentJob, AgentSetting, Effort } from '../entities/agent.entity.js';
import type {
  AgentJobResponse,
  AgentOptionsResponse,
  AgentResponse,
  AgentSettingResponse,
  AgentStatus,
} from '../interfaces/agent-response.interface.js';

export class AgentChoiceDto implements Pick<AgentChoice, keyof AgentChoiceDto> {
  @ApiProperty({ enum: AGENTS, enumName: 'AgentId' }) agent!: AgentId;
  @ApiPropertyOptional({ description: '정하지 않으면 에이전트의 기본 모델이에요.' }) model?: string;
  @ApiPropertyOptional({
    enum: EFFORTS,
    enumName: 'Effort',
    description: '얼마나 깊이 생각할지예요. 고른 모델에 없는 깊이면 기본값으로 바꿔요.',
  })
  effort?: Effort;
}

class SettingDto implements Pick<AgentSetting, keyof SettingDto> {
  @ApiPropertyOptional({ type: AgentChoiceDto }) choice?: AgentChoiceDto;
  @ApiPropertyOptional({ description: '이 일을 시킬 때마다 에이전트에게 함께 알려 줄 글이에요.' })
  guide?: string;
}

export class AgentSettingFormDto extends SettingDto {
  @ApiProperty({ enum: JOBS, enumName: 'AgentJob' }) job!: AgentJob;
}

export class AgentModelDto implements Pick<AgentOptionsResponse['models'][number], keyof AgentModelDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class AgentOptionsDto implements Pick<AgentOptionsResponse, keyof AgentOptionsDto> {
  @ApiProperty({ type: [AgentModelDto] }) models!: AgentModelDto[];
  @ApiProperty({ enum: EFFORTS, enumName: 'Effort', isArray: true }) efforts!: Effort[];
}

export class AgentSettingDto extends SettingDto {
  @ApiPropertyOptional({ type: AgentOptionsDto }) options?: AgentOptionsDto;
}

export class AgentJobDto implements Pick<AgentJobResponse, keyof AgentJobDto> {
  @ApiProperty({ enum: JOBS, enumName: 'AgentJob' }) id!: AgentJob;
  @ApiProperty({ type: AgentSettingDto }) project!: AgentSettingDto;
  @ApiProperty({ type: AgentSettingDto }) mine!: AgentSettingDto;
  @ApiPropertyOptional({ description: '지금 정한 모델로는 내가 시킨 이 일을 할 수 없는 까닭이에요.' })
  problem?: string;
}

export class AgentStatusDto implements Pick<AgentStatus, keyof AgentStatusDto> {
  @ApiProperty({ enum: AGENTS, enumName: 'AgentId' }) id!: AgentId;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ description: '지금 고를 수 없는 까닭이에요.' }) blocked?: string;
}

export class AgentDto implements Pick<AgentResponse, keyof AgentDto> {
  @ApiProperty({ type: [AgentJobDto] }) jobs!: AgentJobDto[];
  @ApiProperty({ type: [AgentStatusDto] }) agents!: AgentStatusDto[];
  @ApiPropertyOptional({ description: '내가 프로젝트의 것을 바꿀 수 없는 까닭이에요.' }) locked?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<AgentChoiceDto, AgentChoice>,
  Covers<AgentOptionsDto, AgentOptionsResponse>,
  Covers<AgentSettingDto, AgentSettingResponse>,
  Covers<AgentJobDto, AgentJobResponse>,
  Covers<AgentStatusDto, AgentStatus>,
  Covers<AgentDto, AgentResponse>,
] = [true, true, true, true, true, true];
