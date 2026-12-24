import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { AccountDto, PersonDto } from '../../account/dto/account.dto.js';
import { RANKS } from '../../membership/constants/membership.constant.js';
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

export class OrganizationPersonDto
  extends IntersectionType(PersonDto, AccountDto)
  implements Pick<OrganizationPersonResponse, keyof OrganizationPersonDto>
{
  @ApiProperty({
    description: '조직의 관리자인지예요. 조직의 모든 워크스페이스에서도 관리자예요.',
  })
  manages!: boolean;
  @ApiProperty({ type: [OrganizationSeatDto], description: '들어가 있는 워크스페이스예요.' })
  workspaces!: OrganizationSeatDto[];
  @ApiPropertyOptional({ description: '이 사람을 내보내거나 관리자에서 내릴 수 없는 까닭이에요.' })
  kept?: string;
}

export class OrganizationDto implements Pick<OrganizationResponse, keyof OrganizationDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ description: '지금 쓰고 있는 사람의 id예요.' }) me!: string;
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
  Covers<OrganizationPersonDto, OrganizationPersonResponse>,
  Covers<OrganizationDto, OrganizationResponse>,
] = [true, true, true, true];
