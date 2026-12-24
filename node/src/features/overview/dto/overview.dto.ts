import { ApiProperty, ApiPropertyOptional, OmitType, PickType } from '@nestjs/swagger';
import { ProjectDto } from '../../directory/dto/directory.dto.js';
import { NOTICE_KINDS } from '../../notice/constants/notice.constant.js';
import type { NoticeKind } from '../../notice/entities/notice.entity.js';
import { TaskDto } from '../../task/dto/task.dto.js';
import { WorkDto } from '../../work/dto/work.dto.js';
import { OVERVIEW_TOPICS } from '../constants/overview.constant.js';
import type { OverviewChange } from '../entities/overview.entity.js';
import type {
  OverviewNotice,
  OverviewNoticesResponse,
  OverviewProject,
  OverviewTask,
  OverviewTasksResponse,
  OverviewWork,
  WorkspaceWaiting,
} from '../interfaces/overview-response.interface.js';

const PROBLEM = '읽지 못해서 빠진 프로젝트가 있으면 알리는 말이에요.';

export class OverviewChangeDto implements OverviewChange {
  @ApiProperty({ enum: OVERVIEW_TOPICS, enumName: 'OverviewTopic', description: '다시 받을 것이에요.' })
  topic!: OverviewChange['topic'];
  @ApiPropertyOptional({ description: '어느 프로젝트의 것인지예요. `directory`면 없어요.' }) project?: string;
}

export class WorkCountDto {
  @ApiProperty({ description: '모든 프로젝트에서 지금 AI가 하고 있는 일의 수예요.' }) count!: number;
}

export class OverviewProjectDto
  extends PickType(ProjectDto, ['id', 'name'])
  implements Pick<OverviewProject, keyof OverviewProjectDto> {}

export class OverviewTaskDto
  extends OmitType(TaskDto, ['prd', 'toSee'])
  implements Pick<OverviewTask, keyof OverviewTaskDto>
{
  @ApiProperty() project!: OverviewProjectDto;
}

export class OverviewTasksDto implements Pick<OverviewTasksResponse, keyof OverviewTasksDto> {
  @ApiProperty({
    type: [OverviewTaskDto],
    description: '내가 결정할 차례인 것이에요. 먼저 올라온 것부터예요.',
  })
  mine!: OverviewTaskDto[];
  @ApiProperty({
    type: [OverviewTaskDto],
    description: '다른 사람을 기다리는 것이에요. 먼저 올라온 것부터예요.',
  })
  others!: OverviewTaskDto[];
  @ApiProperty({ type: [OverviewTaskDto], description: '끝난 것이에요. 나중에 끝난 것부터예요.' })
  closed!: OverviewTaskDto[];
  @ApiPropertyOptional({ description: PROBLEM }) problem?: string;
}

export class OverviewWorkDto extends WorkDto implements Pick<OverviewWork, keyof OverviewWorkDto> {
  @ApiProperty() project!: OverviewProjectDto;
}

export class OverviewNoticeDto implements Pick<OverviewNotice, keyof OverviewNoticeDto> {
  @ApiProperty({ description: '같은 일이면 다시 물어도 같아요.' }) id!: string;
  @ApiProperty() project!: OverviewProjectDto;
  @ApiPropertyOptional({
    description:
      '어느 프로젝트의 일인지 제목 아래에 적는 이름이에요. 프로젝트 하나만 쓰는 사람에게는 적지 않아요.',
  })
  subtitle?: string;
  @ApiProperty({ description: '그 프로젝트가 있는 워크스페이스의 id예요.' }) workspace!: string;
  @ApiProperty({ enum: NOTICE_KINDS, enumName: 'NoticeKind' }) kind!: NoticeKind;
  @ApiProperty() requestId!: string;
  @ApiPropertyOptional({ description: '`task`일 때 내가 할 결정이에요.' }) taskId?: string;
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiProperty({ description: '그 일이 일어난 때예요. 1970년부터 센 초예요.' }) at!: number;
}

export class WorkspaceWaitingDto implements Pick<WorkspaceWaiting, keyof WorkspaceWaitingDto> {
  @ApiProperty() id!: string;
  @ApiProperty({
    description: '그 워크스페이스에서 내가 결정할 차례인 것의 수예요. 알림을 끈 프로젝트의 것도 세요.',
  })
  waiting!: number;
}

export class OverviewNoticesDto implements Pick<OverviewNoticesResponse, keyof OverviewNoticesDto> {
  @ApiProperty({ description: '다음에 물을 때 `after`로 보낼 때예요. 1970년부터 센 초예요.' })
  cursor!: number;
  @ApiProperty({
    type: [OverviewNoticeDto],
    description: '`after`부터 새로 생긴 일이에요. 먼저 일어난 것부터예요. `after`가 없으면 비어 있어요.',
  })
  notices!: OverviewNoticeDto[];
  @ApiProperty({ type: [WorkspaceWaitingDto] }) workspaces!: WorkspaceWaitingDto[];
  @ApiPropertyOptional({ description: PROBLEM }) problem?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<OverviewProjectDto, OverviewProject>,
  Covers<OverviewTaskDto, OverviewTask>,
  Covers<OverviewTasksDto, OverviewTasksResponse>,
  Covers<OverviewWorkDto, OverviewWork>,
  Covers<OverviewNoticeDto, OverviewNotice>,
  Covers<WorkspaceWaitingDto, WorkspaceWaiting>,
  Covers<OverviewNoticesDto, OverviewNoticesResponse>,
] = [true, true, true, true, true, true, true];
