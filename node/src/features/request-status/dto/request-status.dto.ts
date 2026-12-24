import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FeatureRequestDto } from '../../feature-request/dto/feature-request.dto.js';
import { ACTIONS, PHASES, TONES } from '../constants/request-status.constant.js';
import type { Action, Phase, Tone } from '../entities/request-status.entity.js';
import type {
  RequestStatusResponse,
  StatusAction,
  StatusGroup,
  StatusNote,
} from '../interfaces/request-status-response.interface.js';

export class StatusNoteDto implements Pick<StatusNote, keyof StatusNoteDto> {
  @ApiProperty({ enum: TONES, enumName: 'StatusTone' }) tone!: Tone;
  @ApiProperty() text!: string;
  @ApiPropertyOptional({ description: '하기 시작한 때예요. 1970년부터 센 초예요.' }) since?: number;
}

export class StatusActionDto implements Pick<StatusAction, keyof StatusActionDto> {
  @ApiProperty({ enum: ACTIONS, enumName: 'RequestAction' }) kind!: Action;
  @ApiPropertyOptional({ description: '보여 주지만 지금 내가 할 수 없는 까닭이에요.' }) blocked?: string;
}

export class RequestStatusDto
  extends FeatureRequestDto
  implements Pick<RequestStatusResponse, keyof RequestStatusDto>
{
  @ApiProperty({ description: '시작한 사람의 이름이에요.' }) declare author: string;
  @ApiProperty({ type: [String], description: 'PRD를 확정하는 사람의 이름이에요.' })
  declare participants: string[];
  @ApiProperty({ description: '내가 시작했는지예요.' }) mine!: boolean;
  @ApiProperty({ description: '내가 참여하고 있는지예요.' }) joined!: boolean;
  @ApiProperty({ enum: PHASES, enumName: 'RequestPhase' }) phase!: Phase;
  @ApiProperty({ description: '단계의 이름이에요.' }) phaseLabel!: string;
  @ApiPropertyOptional({ type: StatusNoteDto, description: '지금 무엇을 하거나 기다리는지예요.' })
  note?: StatusNoteDto;
  @ApiProperty({ type: [StatusActionDto], description: '지금 이 요청에 할 수 있는 일이에요.' })
  actions!: StatusActionDto[];
}

export class StatusGroupDto implements Pick<StatusGroup, keyof StatusGroupDto> {
  @ApiProperty({ description: '묶음의 이름이에요.' }) label!: string;
  @ApiProperty({ type: [RequestStatusDto] }) requests!: RequestStatusDto[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<RequestStatusDto, RequestStatusResponse>,
  Covers<StatusNoteDto, StatusNote>,
  Covers<StatusActionDto, StatusAction>,
  Covers<StatusGroupDto, StatusGroup>,
] = [true, true, true, true];
