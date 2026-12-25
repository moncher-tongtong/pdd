import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { AccountDto, PersonDto } from '../../account/dto/account.dto.js';
import { NEWCOMERS } from '../constants/team.constant.js';
import type { Member, Need, Newcomer, Policy } from '../entities/team.entity.js';
import type {
  NewMemberResponse,
  RoleResponse,
  TeamPeopleResponse,
  TeamPersonResponse,
  TeamResponse,
} from '../interfaces/team-response.interface.js';

export class RoleFormDto {
  @ApiProperty() label!: string;
}

export class RoleDto extends RoleFormDto implements Pick<RoleResponse, keyof RoleDto> {
  @ApiProperty() id!: string;
  @ApiProperty({ type: [String], description: '맡은 사람의 이름이에요.' }) holders!: string[];
  @ApiProperty({ description: '조직이 맡을 사람을 정해서 프로젝트에서는 바꿀 수 없는 역할인지예요.' })
  byOrganization!: boolean;
}

export class SeatFormDto {
  @ApiProperty({ type: [String], description: '맡은 역할의 id예요.' }) roles!: string[];
  @ApiProperty({ description: '프로젝트의 사람과 역할, 규칙을 정하는 관리자인지예요.' }) manages!: boolean;
}

export class MemberFormDto extends SeatFormDto {
  @ApiProperty({ description: '이 사람이 초대 코드로 들어오면 그 사람이 쓰는 이름으로 바뀌어요.' })
  name!: string;
  @ApiPropertyOptional({
    description: '이 프로젝트만 보여 줄지예요. 워크스페이스의 관리자가 아니면 늘 이 프로젝트만 보여 줘요.',
  })
  guest?: boolean;
}

export class MemberDto
  extends IntersectionType(PersonDto, SeatFormDto)
  implements Pick<Member, keyof MemberDto> {}

export class TeamPersonDto
  extends IntersectionType(MemberDto, AccountDto)
  implements Pick<TeamPersonResponse, keyof TeamPersonDto>
{
  @ApiProperty({ description: '워크스페이스에는 없고 이 프로젝트만 보는 사람이에요.' }) guest!: boolean;
  @ApiPropertyOptional({ description: '이 사람을 빼거나 관리자에서 내릴 수 없는 까닭이에요.' })
  kept?: string;
}

export class TeamPeopleDto implements Pick<TeamPeopleResponse, keyof TeamPeopleDto> {
  @ApiProperty({ type: [TeamPersonDto] }) people!: TeamPersonDto[];
  @ApiProperty({
    type: [PersonDto],
    description: '워크스페이스에 있어서 초대 코드 없이 바로 더할 수 있는 사람이에요.',
  })
  candidates!: PersonDto[];
  @ApiProperty({
    enum: NEWCOMERS,
    enumName: 'Newcomer',
    description:
      '새로 초대한 사람이 무엇이 되는지예요. member는 워크스페이스의 구성원, guest는 이 프로젝트만 보는 손님, choice는 둘 가운데 고를 수 있어요.',
  })
  newcomer!: Newcomer;
}

export class NeedDto implements Pick<Need, keyof NeedDto> {
  @ApiProperty() role!: string;
  @ApiProperty() count!: number;
}

export class PolicyFormDto {
  @ApiProperty() label!: string;
  @ApiProperty({ description: '어떤 물음이 여기에 들어가는지예요. AI가 읽고 넘길지 정해요.' }) when!: string;
  @ApiProperty({ type: [NeedDto], description: '모두 채워야 결정이 끝나요.' }) needs!: NeedDto[];
}

export class PolicyDto extends PolicyFormDto implements Pick<Policy, keyof PolicyDto> {
  @ApiProperty() id!: string;
}

export class QuorumFormDto {
  @ApiProperty() count!: number;
}

export class TeamDto implements Pick<TeamResponse, keyof TeamDto> {
  @ApiProperty({ type: [RoleDto] }) roles!: RoleDto[];
  @ApiProperty({ type: [MemberDto] }) members!: MemberDto[];
  @ApiProperty({ type: [PolicyDto] }) policies!: PolicyDto[];
  @ApiProperty({
    description: '참여자가 이만큼 모여야 아이디어를 컨펌하고, 바로 시작한 작업을 확정할 수 있어요.',
  })
  ideaQuorum!: number;
  @ApiProperty({ description: '지금 쓰고 있는 사람의 id예요.' }) me!: string;
  @ApiPropertyOptional({ description: '내가 바꿀 수 없는 까닭이에요.' }) locked?: string;
  @ApiProperty({
    type: [String],
    description: '사람이 빠져서 끝낼 수 없게 된 결정이에요. 사람을 더하거나 규칙을 바꿔야 해요.',
  })
  short!: string[];
}

export class NewMemberDto implements Pick<NewMemberResponse, keyof NewMemberDto> {
  @ApiProperty({ description: '더한 사람의 id예요.' }) id!: string;
  @ApiProperty() team!: TeamDto;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<RoleDto, RoleResponse>,
  Covers<MemberDto, Member>,
  Covers<NeedDto, Need>,
  Covers<PolicyDto, Policy>,
  Covers<TeamDto, TeamResponse>,
  Covers<NewMemberDto, NewMemberResponse>,
  Covers<TeamPersonDto, TeamPersonResponse>,
  Covers<TeamPeopleDto, TeamPeopleResponse>,
] = [true, true, true, true, true, true, true, true];
