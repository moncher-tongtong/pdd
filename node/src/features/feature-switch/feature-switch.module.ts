import { Module } from '@nestjs/common';
import { SharedModule } from '../../infrastructure/sqlite/shared.module.js';
import { FeatureSwitchService } from './feature-switch.service.js';

/** 운영자가 꺼 둔 기능을 쓰지 못하게, 기능을 맡은 쪽에 까닭을 알려요. */
@Module({
  imports: [SharedModule],
  providers: [FeatureSwitchService],
  exports: [FeatureSwitchService],
})
export class FeatureSwitchModule {}
