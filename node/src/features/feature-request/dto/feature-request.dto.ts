import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CHANGE_KINDS, CHANGE_SIGNS, STATUSES, STEPS } from '../constants/feature-request.constant.js';
import type {
  ChangeKind,
  ChangeSign,
  FeatureProposal,
  FeatureRequest,
  MapChange,
  Status,
  Step,
  Verdict,
} from '../entities/feature-request.entity.js';

export class FeatureProposalDto implements Pick<FeatureProposal, keyof FeatureProposalDto> {
  @ApiProperty() product!: string;
  @ApiProperty() label!: string;
  @ApiProperty() can!: string;
  @ApiProperty() hypothesis!: string;
  @ApiProperty({ type: [String] }) rules!: string[];
  @ApiPropertyOptional({ description: '가설을 확인할 이벤트의 이름이에요.' }) event?: string;
}

export class VerdictDto implements Pick<Verdict, keyof VerdictDto> {
  @ApiProperty() passed!: boolean;
  @ApiProperty() note!: string;
}

export class MapChangeDto implements Pick<MapChange, keyof MapChangeDto> {
  @ApiProperty({ enum: CHANGE_KINDS, enumName: 'ChangeKind' }) kind!: ChangeKind;
  @ApiProperty({ enum: CHANGE_SIGNS, enumName: 'ChangeSign' }) sign!: ChangeSign;
  @ApiProperty() label!: string;
}

export class FeatureRequestDto
  extends FeatureProposalDto
  implements Pick<FeatureRequest, keyof FeatureRequestDto>
{
  @ApiProperty() id!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
  @ApiProperty({ enum: STEPS, enumName: 'Step' }) step!: Step;
  @ApiProperty({ enum: STATUSES, enumName: 'Status' }) status!: Status;
  @ApiPropertyOptional({ description: '멈춘 까닭이나 에이전트가 사람에게 묻는 말이에요.' }) reason?: string;
  @ApiPropertyOptional({ description: '다음 구현에서 고칠 것이에요.' }) feedback?: string;
  @ApiProperty() reworks!: number;
  @ApiPropertyOptional({ type: [VerdictDto], description: 'rules와 순서가 같아요.' }) verdicts?: VerdictDto[];
  @ApiPropertyOptional({ type: [MapChangeDto] }) changes?: MapChangeDto[];
}

export class RevisionDto {
  @ApiProperty() feedback!: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<FeatureProposalDto, FeatureProposal>,
  Covers<VerdictDto, Verdict>,
  Covers<MapChangeDto, MapChange>,
  Covers<FeatureRequestDto, FeatureRequest>,
] = [true, true, true, true];
