import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NamedMapPlaceDto } from '../../product-definition/dto/product-definition.dto.js';
import { PRD_STATES, RULE_CHECKS } from '../constants/request-prd.constant.js';
import type {
  EditedRule,
  Prd,
  PrdAsk,
  PrdDecision,
  PrdEdit,
  PrdRule,
  PrdScreen,
  PrdState,
  ScreenRule,
} from '../entities/request-prd.entity.js';
import type { PrdResponse, RequestPrdResponse } from '../interfaces/request-prd-response.interface.js';

export class PrdLineDto implements Pick<NonNullable<Prd['line']>, keyof PrdLineDto> {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() goal!: string;
}

export class PrdProductDto implements Pick<NonNullable<Prd['product']>, keyof PrdProductDto> {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() problem!: string;
}

export class PrdRuleDto implements Pick<PrdRule, keyof PrdRuleDto> {
  @ApiProperty() id!: string;
  @ApiProperty() text!: string;
  @ApiProperty({ enum: RULE_CHECKS, enumName: 'RuleCheck' }) check!: PrdRule['check'];
}

export class ScreenRuleDto implements Pick<ScreenRule, keyof ScreenRuleDto> {
  @ApiProperty() id!: string;
  @ApiProperty() text!: string;
}

export class PrdScreenDto implements Pick<PrdScreen, keyof PrdScreenDto> {
  @ApiProperty() label!: string;
  @ApiProperty({ description: '어디에 나오는지예요.' }) place!: string;
  @ApiProperty({ type: [String] }) states!: string[];
}

export class PrdDecisionDto implements Pick<PrdDecision, keyof PrdDecisionDto> {
  @ApiProperty() question!: string;
  @ApiProperty() answer!: string;
}

export class PrdAskDto implements Pick<PrdAsk, keyof PrdAskDto> {
  @ApiProperty() id!: string;
  @ApiPropertyOptional({ description: '팀이 정한 결정의 id예요. 없으면 참여자가 정해요.' }) topic?: string;
  @ApiProperty() question!: string;
  @ApiProperty({ description: '왜 사람이 정해야 하는지예요.' }) why!: string;
  @ApiProperty({ description: 'AI가 추천하는 답이에요.' }) suggestion!: string;
  @ApiPropertyOptional({ description: '구현하다 막혀서 물은 것인지예요.' }) fromBuild?: boolean;
  @ApiPropertyOptional({ description: '사람이 정한 답이에요. 아직 기다리면 없어요.' }) answer?: string;
}

export class EditedRuleDto implements Pick<EditedRule, keyof EditedRuleDto> {
  @ApiPropertyOptional({ description: '새로 더한 규칙이면 없어요.' }) id?: string;
  @ApiProperty() text!: string;
  @ApiProperty({ enum: RULE_CHECKS, enumName: 'RuleCheck' }) check!: PrdRule['check'];
}

/** 사람이 화면에서 바로 고칠 수 있는 칸이에요. */
class PrdWrittenDto implements Pick<Prd, keyof PrdWrittenDto> {
  @ApiPropertyOptional({ description: '사람이 할 수 있게 되는 일이에요.' }) can?: string;
  @ApiPropertyOptional({ description: '만들면 달라질 거라고 보는 것이에요.' }) hypothesis?: string;
  @ApiProperty({ type: [PrdScreenDto] }) screens!: PrdScreenDto[];
  @ApiProperty({ type: [String], description: '이번에 하지 않는 것이에요.' }) excluded!: string[];
  @ApiProperty({ type: [String], description: '가설이 맞는지 보려고 셀 행동이에요.' }) events!: string[];
  @ApiPropertyOptional({ description: '셀 행동이 없으면 그 까닭이에요.' }) uncounted?: string;
  @ApiProperty({ type: [PrdDecisionDto] }) decided!: PrdDecisionDto[];
  @ApiProperty({ type: [String], description: '아직 정하지 않은 물음이에요.' }) open!: string[];
}

export class PrdEditDto extends PrdWrittenDto implements Pick<PrdEdit, keyof PrdEditDto> {
  @ApiProperty({ description: '보고 고친 PRD의 version이에요. 그사이 바뀌었으면 받지 않아요.' })
  version!: number;
  @ApiProperty({ type: [EditedRuleDto] }) rules!: EditedRuleDto[];
}

export class PrdDto extends PrdWrittenDto implements Pick<PrdResponse, keyof PrdDto> {
  @ApiPropertyOptional({ type: PrdLineDto }) line?: PrdLineDto;
  @ApiPropertyOptional({ type: PrdProductDto }) product?: PrdProductDto;
  @ApiProperty({ type: [PrdRuleDto] }) rules!: PrdRuleDto[];
  @ApiPropertyOptional({
    type: NamedMapPlaceDto,
    description: '기능이 들어갈 제품이에요. 아직 정하지 않았으면 없어요.',
  })
  place?: NamedMapPlaceDto;
  @ApiProperty({
    type: [PrdDecisionDto],
    description: '역할에게 넘긴 물음과 구현하다 막혀서 물은 것 가운데 사람이 답한 것이에요.',
  })
  answered!: PrdDecisionDto[];
}

export class RequestPrdDto implements Pick<RequestPrdResponse, keyof RequestPrdDto> {
  @ApiProperty({ enum: PRD_STATES, enumName: 'PrdState' }) state!: PrdState;
  @ApiPropertyOptional({ description: '옮겨 적고 있으면 적기 시작한 때예요. 1970년부터 센 초예요.' })
  writingSince?: number;
  @ApiPropertyOptional({ description: '옮겨 적지 못한 까닭이에요.' }) problem?: string;
  @ApiPropertyOptional({
    type: PrdDto,
    description: '마지막으로 적은 것이에요. 다시 적는 동안에도 내놓아요.',
  })
  prd?: PrdDto;
  @ApiPropertyOptional({ description: '내놓은 PRD를 가리켜요. 내용이 바뀌면 달라져요.' }) version?: number;
  @ApiPropertyOptional({ description: '지금 내가 바로 고칠 수 없는 까닭이에요.' }) locked?: string;
  @ApiProperty({ type: [String], description: '만들기 전에 이야기해서 정해야 하는 것이에요.' })
  left!: string[];
  @ApiProperty({
    type: [String],
    description: '만들기 전에 역할이나 참여자의 결정을 받아야 하는 물음이에요.',
  })
  waiting!: string[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<PrdLineDto, NonNullable<Prd['line']>>,
  Covers<PrdProductDto, NonNullable<Prd['product']>>,
  Covers<PrdRuleDto, PrdRule>,
  Covers<PrdScreenDto, PrdScreen>,
  Covers<PrdDecisionDto, PrdDecision>,
  Covers<PrdAskDto, PrdAsk>,
  Covers<EditedRuleDto, EditedRule>,
  Covers<PrdEditDto, PrdEdit>,
  Covers<PrdDto, PrdResponse>,
  Covers<RequestPrdDto, RequestPrdResponse>,
] = [true, true, true, true, true, true, true, true, true, true];
