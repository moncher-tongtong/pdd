import { ApiProperty } from '@nestjs/swagger';

export class MuteDto {
  @ApiProperty({ description: '이 프로젝트의 알림을 껐는지예요.' }) muted!: boolean;
}
