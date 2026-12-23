import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IDEA_STAGES, PLACE_KINDS, SUMMARY_STATES } from '../constants/idea.constant.js';
import type {
  IdeaProposal,
  IdeaStage,
  IdeaSummary,
  NamedPlace,
  Place,
  SummaryState,
} from '../entities/idea.entity.js';
import type { IdeaResponse, OpinionResponse } from '../interfaces/idea-response.interface.js';

export class IdeaPlaceDto implements Pick<Place, keyof IdeaPlaceDto> {
  @ApiProperty({ enum: PLACE_KINDS, enumName: 'IdeaPlaceKind' }) kind!: Place['kind'];
  @ApiProperty() id!: string;
}

export class NamedIdeaPlaceDto extends IdeaPlaceDto implements Pick<NamedPlace, keyof NamedIdeaPlaceDto> {
  @ApiProperty({ description: '제품군부터 이어 적은 이름이에요.' }) label!: string;
}

export class IdeaEditDto implements Pick<IdeaProposal, keyof IdeaEditDto> {
  @ApiProperty() label!: string;
  @ApiProperty({ description: '무엇을 왜 하고 싶은지예요.' }) body!: string;
  @ApiPropertyOptional({ description: '참고할 Figma 화면의 주소예요.' }) figma?: string;
}

export class IdeaProposalDto extends IdeaEditDto implements Pick<IdeaProposal, keyof IdeaProposalDto> {
  @ApiPropertyOptional({ type: IdeaPlaceDto, description: '맵에서 고르고 적었으면 그 자리예요.' })
  place?: IdeaPlaceDto;
}

export class OpinionFormDto {
  @ApiProperty() text!: string;
}

export class OpinionDto extends OpinionFormDto implements Pick<OpinionResponse, keyof OpinionDto> {
  @ApiProperty() id!: number;
  @ApiProperty() author!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
  @ApiProperty({ description: '올린 사람이 뺐는지예요. 뺀 의견은 PRD로 넘어가지 않아요.' }) dropped!: boolean;
}

export class IdeaSummaryDto implements Pick<IdeaSummary, keyof IdeaSummaryDto> {
  @ApiPropertyOptional({ description: '지금 무엇이 불편한지예요.' }) problem?: string;
  @ApiProperty({ description: '무엇을 하자는 것인지예요.' }) proposal!: string;
  @ApiPropertyOptional({ description: '하면 무엇이 달라질 거라고 보는지예요.' }) effect?: string;
}

export class IdeaDto extends IdeaProposalDto implements Pick<IdeaResponse, keyof IdeaDto> {
  @ApiPropertyOptional({ type: NamedIdeaPlaceDto }) declare place?: NamedIdeaPlaceDto;
  @ApiProperty() id!: string;
  @ApiProperty() author!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
  @ApiProperty({ enum: IDEA_STAGES, enumName: 'IdeaStage' }) stage!: IdeaStage;
  @ApiProperty({ type: [OpinionDto] }) opinions!: OpinionDto[];
  @ApiProperty({ description: '내가 올렸는지예요. 올린 사람만 컨펌해요.' }) mine!: boolean;
  @ApiProperty({ type: [String] }) participants!: string[];
  @ApiProperty({ description: '내가 참여하고 있는지예요.' }) joined!: boolean;
  @ApiProperty({ enum: SUMMARY_STATES, enumName: 'SummaryState' }) summaryState!: SummaryState;
  @ApiPropertyOptional({ description: '정리하고 있으면 시작한 때예요. 1970년부터 센 초예요.' })
  summarizingSince?: number;
  @ApiPropertyOptional() summary?: IdeaSummaryDto;
  @ApiPropertyOptional({ description: '정리하지 못한 까닭이에요.' }) problem?: string;
  @ApiPropertyOptional({ description: '지금 내가 컨펌할 수 없는 까닭이에요.' }) blocked?: string;
  @ApiPropertyOptional({ description: '있으면 같은 id의 요청에서 PRD를 쓰고 있어요.' }) confirmedBy?: string;
  @ApiPropertyOptional({ description: '지금 내가 PRD를 지울 수 없는 까닭이에요.' }) kept?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<IdeaPlaceDto, Place>,
  Covers<NamedIdeaPlaceDto, NamedPlace>,
  Covers<IdeaProposalDto, IdeaProposal>,
  Covers<OpinionDto, OpinionResponse>,
  Covers<IdeaSummaryDto, IdeaSummary>,
  Covers<IdeaDto, IdeaResponse>,
] = [true, true, true, true, true, true];
