import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NamedMapPlaceDto, MapPlaceDto } from '../../product-definition/dto/product-definition.dto.js';
import { IDEA_ACTIONS, IDEA_STAGES } from '../constants/idea.constant.js';
import type { IdeaAction, IdeaProposal, IdeaStage, IdeaSummary } from '../entities/idea.entity.js';
import type {
  IdeaActionResponse,
  IdeaGroup,
  IdeaResponse,
  OpinionResponse,
} from '../interfaces/idea-response.interface.js';

export class IdeaEditDto implements Pick<IdeaProposal, keyof IdeaEditDto> {
  @ApiProperty() label!: string;
  @ApiProperty({ description: '무엇을 왜 하고 싶은지예요.' }) body!: string;
  @ApiPropertyOptional({ description: '참고할 Figma 화면의 주소예요.' }) figma?: string;
}

export class IdeaProposalDto extends IdeaEditDto implements Pick<IdeaProposal, keyof IdeaProposalDto> {
  @ApiPropertyOptional({ type: MapPlaceDto, description: '맵에서 고르고 적었으면 그 자리예요.' })
  place?: MapPlaceDto;
}

export class OpinionFormDto {
  @ApiProperty() text!: string;
}

export class OpinionDto extends OpinionFormDto implements Pick<OpinionResponse, keyof OpinionDto> {
  @ApiProperty({ type: 'integer' }) id!: number;
  @ApiProperty() author!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
  @ApiProperty({ description: '올린 사람이 뺐는지예요. 뺀 의견은 PRD로 넘어가지 않아요.' }) dropped!: boolean;
}

export class IdeaSummaryDto implements Pick<IdeaSummary, keyof IdeaSummaryDto> {
  @ApiPropertyOptional({ description: '지금 무엇이 불편한지예요.' }) problem?: string;
  @ApiProperty({ description: '무엇을 하자는 것인지예요.' }) proposal!: string;
  @ApiPropertyOptional({ description: '하면 무엇이 달라질 거라고 보는지예요.' }) effect?: string;
}

export class IdeaActionDto implements Pick<IdeaActionResponse, keyof IdeaActionDto> {
  @ApiProperty({ enum: IDEA_ACTIONS, enumName: 'IdeaAction' }) kind!: IdeaAction;
  @ApiPropertyOptional({ description: '보여 주지만 지금 내가 할 수 없는 까닭이에요.' }) blocked?: string;
}

export class IdeaDto extends IdeaProposalDto implements Pick<IdeaResponse, keyof IdeaDto> {
  @ApiPropertyOptional({ type: NamedMapPlaceDto }) declare place?: NamedMapPlaceDto;
  @ApiProperty() id!: string;
  @ApiProperty() author!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
  @ApiProperty({ enum: IDEA_STAGES, enumName: 'IdeaStage' }) stage!: IdeaStage;
  @ApiProperty({ description: '단계의 이름이에요.' }) stageLabel!: string;
  @ApiProperty({ type: [OpinionDto] }) opinions!: OpinionDto[];
  @ApiProperty({
    description:
      '내가 맡았는지예요. 올린 사람이 맡고, 나갔으면 서버를 띄운 사람이 이어받아요. 맡은 사람만 컨펌해요.',
  })
  mine!: boolean;
  @ApiProperty({ type: [String] }) participants!: string[];
  @ApiProperty({ description: '내가 참여하고 있는지예요.' }) joined!: boolean;
  @ApiPropertyOptional({ description: '정리하고 있으면 시작한 때예요. 1970년부터 센 초예요.' })
  summarizingSince?: number;
  @ApiPropertyOptional() summary?: IdeaSummaryDto;
  @ApiPropertyOptional({ description: '정리하지 못한 까닭이에요.' }) problem?: string;
  @ApiPropertyOptional({ description: '지금 내가 컨펌할 수 없는 까닭이에요.' }) blocked?: string;
  @ApiPropertyOptional({ description: '있으면 같은 id의 요청에서 PRD를 쓰고 있어요.' }) confirmedBy?: string;
  @ApiProperty({ type: [IdeaActionDto], description: '지금 이 아이디어에 할 수 있는 일이에요.' })
  actions!: IdeaActionDto[];
}

export class IdeaGroupDto implements Pick<IdeaGroup, keyof IdeaGroupDto> {
  @ApiProperty({ description: '단계의 이름이에요.' }) label!: string;
  @ApiProperty({ type: [IdeaDto] }) ideas!: IdeaDto[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<IdeaProposalDto, IdeaProposal>,
  Covers<OpinionDto, OpinionResponse>,
  Covers<IdeaSummaryDto, IdeaSummary>,
  Covers<IdeaActionDto, IdeaActionResponse>,
  Covers<IdeaDto, IdeaResponse>,
  Covers<IdeaGroupDto, IdeaGroup>,
] = [true, true, true, true, true, true];
