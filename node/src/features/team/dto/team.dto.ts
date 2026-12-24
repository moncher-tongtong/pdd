import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Member, Need, Policy, Role } from '../entities/team.entity.js';
import type { TeamResponse } from '../interfaces/team-response.interface.js';

export class RoleFormDto {
  @ApiProperty() label!: string;
}

export class RoleDto extends RoleFormDto implements Pick<Role, keyof RoleDto> {
  @ApiProperty() id!: string;
}

export class SeatFormDto {
  @ApiProperty({ type: [String], description: '맡은 역할의 id예요.' }) roles!: string[];
}

export class MemberFormDto extends SeatFormDto {
  @ApiProperty({ description: '계정을 만들 때 본인이 다시 적어요.' }) name!: string;
}

export class MemberDto extends MemberFormDto implements Pick<Member, keyof MemberDto> {
  @ApiProperty() id!: string;
  @ApiPropertyOptional({ description: '이 주소로 로그인해요. 계정을 만들기 전이면 없어요.' }) email?: string;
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
  @ApiPropertyOptional({ description: '내가 팀을 바꿀 수 없는 까닭이에요.' }) locked?: string;
  @ApiProperty({
    type: [String],
    description: '사람이 빠져서 끝낼 수 없게 된 결정이에요. 사람을 더하거나 규칙을 바꿔야 해요.',
  })
  short!: string[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<RoleDto, Role>,
  Covers<MemberDto, Member>,
  Covers<NeedDto, Need>,
  Covers<PolicyDto, Policy>,
  Covers<TeamDto, TeamResponse>,
] = [true, true, true, true, true];
