import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ServerPlanRow, ServerPlanSheet } from '../../../utils/server-plan.util.js';
import { PrdAskDto, PrdDto, ScreenRuleDto } from '../../request-prd/dto/request-prd.dto.js';
import { TASK_KINDS, TASK_STATES } from '../constants/task.constant.js';
import type { TaskKind, TaskState } from '../entities/task.entity.js';
import type { NeedProgress, TaskResponse, VoteResponse } from '../interfaces/task-response.interface.js';

export class VoteFormDto {
  @ApiProperty({ description: '받아들이거나 답하면 true, 돌려보내면 false예요.' }) approve!: boolean;
  @ApiPropertyOptional({ description: '물음에 정한 답이나 돌려보내는 까닭이에요.' }) note?: string;
}

export class VoteDto extends VoteFormDto implements Pick<VoteResponse, keyof VoteDto> {
  @ApiProperty() member!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: [String] }) roles!: string[];
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
}

export class NeedProgressDto implements Pick<NeedProgress, keyof NeedProgressDto> {
  @ApiProperty() label!: string;
  @ApiProperty() count!: number;
  @ApiProperty() done!: number;
}

export class ServerPlanRowDto implements Pick<ServerPlanRow, keyof ServerPlanRowDto> {
  @ApiProperty() label!: string;
  @ApiProperty() value!: string;
  @ApiPropertyOptional({ description: '바뀌었으면 앞의 값이에요.' }) before?: string;
}

export class ServerPlanDto implements Pick<ServerPlanSheet, keyof ServerPlanDto> {
  @ApiProperty({ description: 'AI가 이 구성으로 정한 까닭이에요.' }) why!: string;
  @ApiProperty({ description: '한 달에 나올 것으로 보는 비용이에요.' }) monthly!: string;
  @ApiPropertyOptional({ description: '비용이 바뀌었으면 앞의 비용이에요.' }) monthlyBefore?: string;
  @ApiProperty({ type: [ServerPlanRowDto] }) rows!: ServerPlanRowDto[];
}

export class TaskDto implements Pick<TaskResponse, keyof TaskDto> {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: TASK_KINDS, enumName: 'TaskKind' }) kind!: TaskKind;
  @ApiProperty() requestId!: string;
  @ApiProperty({ description: '보고 결정할 PRD의 판이에요.' }) prdVersion!: number;
  @ApiProperty({ description: '어느 요청의 결정인지예요.' }) label!: string;
  @ApiProperty({ description: '무엇을 결정하는지예요.' }) topic!: string;
  @ApiPropertyOptional({ type: PrdAskDto, description: '답할 물음이에요.' }) ask?: PrdAskDto;
  @ApiPropertyOptional({ description: '구현을 저절로 이어 가지 못한 까닭이에요.' }) reason?: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
  @ApiProperty({ enum: TASK_STATES, enumName: 'TaskState' }) state!: TaskState;
  @ApiProperty({ type: [VoteDto] }) votes!: VoteDto[];
  @ApiProperty({ type: [NeedProgressDto], description: '끝났으면 비어 있어요.' }) needs!: NeedProgressDto[];
  @ApiPropertyOptional({ description: '기다리는 동안 결정해야 할 역할이나 사람을 이은 말이에요.' })
  waited?: string;
  @ApiPropertyOptional({ description: '기다리는 동안 필요한 결정 가운데 모인 몫이에요. 0부터 1까지예요.' })
  progress?: number;
  @ApiPropertyOptional({
    description:
      '기다리는 동안 답 칸에 미리 적어 둘 답이에요. 마지막에 나온 답이나, 아직 없으면 AI가 권한 답이에요.',
  })
  proposed?: string;
  @ApiProperty({ description: '내가 결정할 차례인지예요.' }) mine!: boolean;
  @ApiPropertyOptional({ description: '지금 내가 결정할 수 없는 까닭이에요.' }) blocked?: string;
  @ApiPropertyOptional({ description: 'PRD를 확정하거나 물음에 답하는 동안 볼 PRD예요.' }) prd?: PrdDto;
  @ApiPropertyOptional({
    type: [ScreenRuleDto],
    description: '보고 합칠지 정하는 동안 화면에서 봐야 하는 규칙이에요.',
  })
  toSee?: ScreenRuleDto[];
  @ApiPropertyOptional({ type: ServerPlanDto, description: '확정할 서버 구성과 예상 비용이에요.' })
  serverPlan?: ServerPlanDto;
  @ApiPropertyOptional({ description: 'AI가 이야기를 PRD에 옮기는 동안 무엇을 하고 있는지예요.' })
  doing?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<VoteDto, VoteResponse>,
  Covers<NeedProgressDto, NeedProgress>,
  Covers<ServerPlanRowDto, ServerPlanRow>,
  Covers<ServerPlanDto, ServerPlanSheet>,
  Covers<TaskDto, TaskResponse>,
] = [true, true, true, true, true];
