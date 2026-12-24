import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OVERVIEW_TOPICS } from '../constants/overview.constant.js';
import type { OverviewChange } from '../entities/overview.entity.js';

export class OverviewChangeDto implements OverviewChange {
  @ApiProperty({ enum: OVERVIEW_TOPICS, enumName: 'OverviewTopic', description: '다시 받을 것이에요.' })
  topic!: OverviewChange['topic'];
  @ApiPropertyOptional({ description: '어느 프로젝트의 것인지예요. `directory`면 없어요.' }) project?: string;
}

export class WorkCountDto {
  @ApiProperty({ description: '모든 프로젝트에서 지금 AI가 하고 있는 일의 수예요.' }) count!: number;
}
