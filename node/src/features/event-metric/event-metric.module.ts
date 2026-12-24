import { Module } from '@nestjs/common';
import { MacModule } from '../../infrastructure/runner/mac.module.js';
import { CodeStructureModule } from '../code-structure/code-structure.module.js';
import { EventMetricController } from './event-metric.controller.js';
import { EventMetricService } from './event-metric.service.js';

/** 코드에 있는 이벤트의 지표를 분석 도구에서 읽어 내놓아요. */
@Module({
  imports: [CodeStructureModule, MacModule],
  controllers: [EventMetricController],
  providers: [EventMetricService],
})
export class EventMetricModule {}
