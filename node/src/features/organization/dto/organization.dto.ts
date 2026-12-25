import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { AccountDto, PersonDto } from '../../account/dto/account.dto.js';
import { RANKS } from '../../membership/constants/membership.constant.js';
import type { Role } from '../../team/entities/team.entity.js';
import type { Rank } from '../../membership/interfaces/membership-response.interface.js';
import type {
  NewOrganizationResponse,
  OrganizationPersonResponse,
  OrganizationResponse,
  OrganizationSeatResponse,
} from '../interfaces/organization-response.interface.js';

export class NewOrganizationDto implements Pick<NewOrganizationResponse, keyof NewOrganizationDto> {
  @ApiProperty() id!: string;
  @ApiProperty({ description: '함께 만든 워크스페이스의 id예요.' }) workspace!: string;
}

export class OrganizationSeatDto implements Pick<OrganizationSeatResponse, keyof OrganizationSeatDto> {
  @ApiProperty({ description: '워크스페이스의 id예요.' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({
    enum: RANKS,
    enumName: 'Rank',
    description: '워크스페이스에서 무엇인지예요. guest는 초대받은 프로젝트만 보는 손님이에요.',
  })
  rank!: Rank;
  @ApiProperty({
    type: [String],
    description: '그 워크스페이스에서 들어간 프로젝트의 이름이에요. 보관한 것은 이름 뒤에 (보관)이 붙어요.',
  })
  projects!: string[];
}

export class OrganizationRoleDto implements Pick<Role, keyof OrganizationRoleDto> {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
}

export class OrganizationPersonDto
  extends IntersectionType(PersonDto, AccountDto)
  implements Pick<OrganizationPersonResponse, keyof OrganizationPersonDto>
{
  @ApiProperty({
    description: '조직의 관리자인지예요. 조직의 모든 워크스페이스에서도 관리자예요.',
  })
  manages!: boolean;
  @ApiProperty({
    type: [String],
    description: '조직에서 맡은 역할의 id예요. 모든 프로젝트에서 그 역할의 결정을 해요.',
  })
  roles!: string[];
  @ApiProperty({ type: [OrganizationSeatDto], description: '들어가 있는 워크스페이스예요.' })
  workspaces!: OrganizationSeatDto[];
  @ApiPropertyOptional({ description: '이 사람을 내보내거나 관리자에서 내릴 수 없는 까닭이에요.' })
  kept?: string;
}

export class OrganizationDto implements Pick<OrganizationResponse, keyof OrganizationDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ description: '지금 쓰고 있는 사람의 id예요.' }) me!: string;
  @ApiProperty({ type: [OrganizationRoleDto], description: '조직이 맡을 사람을 정하는 역할이에요.' })
  roles!: OrganizationRoleDto[];
  @ApiProperty({
    type: [OrganizationPersonDto],
    description: '모든 워크스페이스의 사람이에요. 초대받은 프로젝트만 보는 손님까지 있어요.',
  })
  people!: OrganizationPersonDto[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<NewOrganizationDto, NewOrganizationResponse>,
  Covers<OrganizationSeatDto, OrganizationSeatResponse>,
  Covers<OrganizationRoleDto, Role>,
  Covers<OrganizationPersonDto, OrganizationPersonResponse>,
  Covers<OrganizationDto, OrganizationResponse>,
] = [true, true, true, true, true];
