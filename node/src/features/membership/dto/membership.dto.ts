import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { AccountDto, PersonDto } from '../../account/dto/account.dto.js';
import { GRADES } from '../../directory/constants/directory.constant.js';
import type { Grade } from '../../directory/entities/directory.entity.js';
import { RANKS } from '../constants/membership.constant.js';
import type {
  MembershipResponse,
  NewPersonResponse,
  Rank,
  WorkspacePersonResponse,
  WorkspaceProjectResponse,
} from '../interfaces/membership-response.interface.js';

export class NameFormDto {
  @ApiProperty() name!: string;
}

export class WorkspaceFormDto extends NameFormDto {
  @ApiPropertyOptional({
    description: '조직의 이름이에요. 조직에 아직 이름이 없으면 꼭 적고, 이미 있으면 쓰지 않아요.',
  })
  organization?: string;
}

export class GradeFormDto {
  @ApiProperty({ description: '워크스페이스의 관리자인지예요.' }) manages!: boolean;
}

export class WorkspacePersonDto
  extends IntersectionType(PersonDto, AccountDto)
  implements Pick<WorkspacePersonResponse, keyof WorkspacePersonDto>
{
  @ApiProperty({
    enum: RANKS,
    enumName: 'Rank',
    description: '워크스페이스에서 무엇인지예요. guest는 초대받은 프로젝트만 보는 손님이에요.',
  })
  rank!: Rank;
  @ApiProperty({
    type: [String],
    description: '들어간 프로젝트의 이름이에요. 내가 있는 줄 아는 것만 있어요.',
  })
  projects!: string[];
  @ApiPropertyOptional({ description: '이 사람을 내보내거나 관리자에서 내릴 수 없는 까닭이에요.' })
  kept?: string;
}

export class WorkspaceProjectDto implements Pick<WorkspaceProjectResponse, keyof WorkspaceProjectDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ description: '초대한 사람만 있는 줄 알아요.' }) private!: boolean;
  @ApiProperty({ type: [String], description: '관리자의 이름이에요. 아무도 없으면 비어 있어요.' })
  managers!: string[];
  @ApiProperty({ description: '들어간 사람의 수예요.' }) people!: number;
  @ApiPropertyOptional({
    enum: GRADES,
    enumName: 'Grade',
    description: '내가 들어가면 무엇이 되는지예요. 들어가도 달라지지 않으면 없어요.',
  })
  enters?: Grade;
}

export class MembershipDto implements Pick<MembershipResponse, keyof MembershipDto> {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiPropertyOptional({ description: '정하기 전에는 없어요.' }) name?: string;
  @ApiProperty({ description: '지금 쓰고 있는 사람의 id예요.' }) me!: string;
  @ApiPropertyOptional({ description: '이름과 사람을 내가 바꿀 수 없는 까닭이에요.' }) locked?: string;
  @ApiProperty({ type: [WorkspacePersonDto] }) people!: WorkspacePersonDto[];
  @ApiProperty({ type: [WorkspaceProjectDto], description: '내가 있는 줄 아는 프로젝트예요.' })
  projects!: WorkspaceProjectDto[];
}

export class NewPersonDto implements Pick<NewPersonResponse, keyof NewPersonDto> {
  @ApiProperty({ description: '더한 사람의 id예요.' }) id!: string;
  @ApiProperty() workspace!: MembershipDto;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<WorkspacePersonDto, WorkspacePersonResponse>,
  Covers<WorkspaceProjectDto, WorkspaceProjectResponse>,
  Covers<MembershipDto, MembershipResponse>,
  Covers<NewPersonDto, NewPersonResponse>,
] = [true, true, true, true];
