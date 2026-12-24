import { ApiProperty } from '@nestjs/swagger';
import { IDEA_STAGES } from '../../idea/constants/idea.constant.js';
import type { IdeaStage } from '../../idea/entities/idea.entity.js';
import { MapPlaceDto } from '../../product-definition/dto/product-definition.dto.js';
import { PHASES } from '../../request-status/constants/request-status.constant.js';
import type { Phase } from '../../request-status/entities/request-status.entity.js';
import type { PlacePlan } from '../interfaces/place-plan-response.interface.js';

export class PlannedIdeaDto implements Pick<PlacePlan['ideas'][number], keyof PlannedIdeaDto> {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ enum: IDEA_STAGES, enumName: 'IdeaStage' }) stage!: IdeaStage;
  @ApiProperty({ description: '단계의 이름이에요.' }) stageLabel!: string;
}

export class PlannedWorkDto implements Pick<PlacePlan['works'][number], keyof PlannedWorkDto> {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ enum: PHASES, enumName: 'RequestPhase' }) phase!: Phase;
  @ApiProperty({ description: '단계의 이름이에요.' }) phaseLabel!: string;
}

export class PlacePlanDto extends MapPlaceDto implements Pick<PlacePlan, keyof PlacePlanDto> {
  @ApiProperty({ type: [PlannedIdeaDto] }) ideas!: PlannedIdeaDto[];
  @ApiProperty({ type: [PlannedWorkDto], description: '아이디어 없이 바로 시작한 작업이에요.' })
  works!: PlannedWorkDto[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<PlannedIdeaDto, PlacePlan['ideas'][number]>,
  Covers<PlannedWorkDto, PlacePlan['works'][number]>,
  Covers<PlacePlanDto, PlacePlan>,
] = [true, true, true];
