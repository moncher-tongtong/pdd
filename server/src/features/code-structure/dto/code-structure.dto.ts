import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ApiPropertyOptions } from '@nestjs/swagger';
import { LINK_KINDS, NODE_KINDS, OUTCOMES } from '../constants/code-structure.constant.js';
import type {
  CodeStructure,
  FoundLink,
  FoundNode,
  LinkKind,
  NodeKind,
  Place,
  Results,
  Signal,
} from '../entities/code-structure.entity.js';

// 스캐너와 약속한 모양을 OpenAPI로 적어요. 받을 때의 검사는 `CODE_STRUCTURE_SPECS`가 해요.

const strings: ApiPropertyOptions = { type: [String] };

export class FoundNodeDto implements Pick<FoundNode, keyof FoundNodeDto> {
  @ApiProperty({ description: '코드에서 이 노드를 가리키는 이름이에요.' }) anchor!: string;
  @ApiProperty({ enum: NODE_KINDS, enumName: 'NodeKind' }) kind!: NodeKind;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ description: '앞에 나온 노드의 anchor예요.' }) parent?: string;
  @ApiPropertyOptional(strings) flags?: string[];
  @ApiPropertyOptional(strings) events?: string[];
}

export class FoundLinkDto implements Pick<FoundLink, keyof FoundLinkDto> {
  @ApiProperty() from!: string;
  @ApiProperty() to!: string;
  @ApiProperty({ enum: LINK_KINDS, enumName: 'LinkKind' }) kind!: LinkKind;
  @ApiPropertyOptional() when?: string;
}

export class PlaceDto implements Pick<Place, keyof PlaceDto> {
  @ApiProperty() file!: string;
  @ApiProperty({ minimum: 1 }) line!: number;
}

export class SignalDto implements Pick<Signal, keyof SignalDto> {
  @ApiProperty({ description: '코드에서 부르는 이름이에요.' }) name!: string;
  @ApiProperty({ description: '원격에서 쓰는 키예요.' }) key!: string;
  @ApiProperty({ type: [PlaceDto], description: '코드에서 쓴 곳이에요.' }) uses!: PlaceDto[];
}

export class ResultsDto implements Pick<Results, keyof ResultsDto> {
  @ApiProperty({ description: '테스트를 돌린 때예요. 1970년부터 센 초예요.' }) ranAt!: number;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string', enum: [...OUTCOMES] },
    description: "'Suite/테스트 이름'마다 결과예요.",
  })
  outcomes!: Record<string, string>;
}

export class CodeStructureDto implements Pick<CodeStructure, keyof CodeStructureDto> {
  @ApiProperty({ type: [FoundNodeDto] }) nodes!: FoundNodeDto[];
  @ApiProperty({ type: [FoundLinkDto] }) links!: FoundLinkDto[];
  @ApiProperty(strings) tests!: string[];
  @ApiPropertyOptional({ type: ResultsDto }) results?: ResultsDto;
  @ApiPropertyOptional({ type: [SignalDto], description: '코드의 `Flag` enum에 적힌 원격 플래그예요.' })
  flags?: SignalDto[];
  @ApiPropertyOptional({ type: [SignalDto], description: '코드의 `Event` enum에 적힌 이벤트예요.' })
  events?: SignalDto[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<FoundNodeDto, FoundNode>,
  Covers<FoundLinkDto, FoundLink>,
  Covers<PlaceDto, Place>,
  Covers<SignalDto, Signal>,
  Covers<ResultsDto, Results>,
  Covers<CodeStructureDto, CodeStructure>,
] = [true, true, true, true, true, true];
