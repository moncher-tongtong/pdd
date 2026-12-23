import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PrdDto } from '../../request-prd/dto/request-prd.dto.js';
import { TASK_KINDS } from '../../team/constants/team.constant.js';
import type { TaskKind } from '../../team/entities/team.entity.js';
import { TASK_STATES } from '../constants/task.constant.js';
import type { TaskState, Vote } from '../entities/task.entity.js';
import type { TaskResponse, NeedProgress } from '../interfaces/task-response.interface.js';

export class VoteFormDto {
  @ApiProperty({ description: '받아들이면 true, 고치라고 돌려보내면 false예요.' }) approve!: boolean;
  @ApiPropertyOptional({ description: '돌려보낼 때 고칠 것이에요.' }) note?: string;
}

export class VoteDto extends VoteFormDto implements Pick<Vote, keyof VoteDto> {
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

export class TaskDto implements Pick<TaskResponse, keyof TaskDto> {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: TASK_KINDS, enumName: 'TaskKind' }) kind!: TaskKind;
  @ApiProperty() requestId!: string;
  @ApiProperty({ description: '보고 결정할 PRD의 판이에요.' }) prdVersion!: number;
  @ApiProperty({ description: '어느 요청의 결정인지예요.' }) label!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
  @ApiProperty({ enum: TASK_STATES, enumName: 'TaskState' }) state!: TaskState;
  @ApiProperty({ type: [VoteDto] }) votes!: VoteDto[];
  @ApiProperty({ type: [NeedProgressDto], description: '끝났으면 비어 있어요.' }) needs!: NeedProgressDto[];
  @ApiProperty({ description: '내가 결정할 차례인지예요.' }) mine!: boolean;
  @ApiPropertyOptional({ description: '지금 내가 결정할 수 없는 까닭이에요.' }) blocked?: string;
  @ApiPropertyOptional({ description: '기다리는 동안 보고 결정할 PRD예요.' }) prd?: PrdDto;
  @ApiPropertyOptional({ description: '돌려보낸 것을 에이전트가 고치는 동안 무엇을 하고 있는지예요.' })
  doing?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<VoteDto, Vote>,
  Covers<NeedProgressDto, NeedProgress>,
  Covers<TaskDto, TaskResponse>,
] = [true, true, true];
