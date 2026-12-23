import { ApiProperty } from '@nestjs/swagger';
import { TOPICS } from '../constants/live.constant.js';
import type { Topic } from '../entities/live.entity.js';

export class ChangeDto {
  @ApiProperty({ enum: TOPICS, enumName: 'Topic', description: '다시 받을 것이에요.' }) topic!: Topic;
}
