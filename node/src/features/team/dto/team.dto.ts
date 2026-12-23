import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TASK_KINDS } from '../constants/team.constant.js';
import type { TaskKind, Member, Need, Policy, Role } from '../entities/team.entity.js';
import type { TeamResponse } from '../interfaces/team-response.interface.js';

export class RoleFormDto {
  @ApiProperty() label!: string;
}

export class RoleDto extends RoleFormDto implements Pick<Role, keyof RoleDto> {
  @ApiProperty() id!: string;
}

export class MemberFormDto {
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ description: '로그인이 생기면 이 주소로 누구인지 알아봐요.' }) email?: string;
  @ApiProperty({ type: [String], description: '맡은 역할의 id예요.' }) roles!: string[];
}

export class MemberDto extends MemberFormDto implements Pick<Member, keyof MemberDto> {
  @ApiProperty() id!: string;
}

export class NeedDto implements Pick<Need, keyof NeedDto> {
  @ApiProperty() role!: string;
  @ApiProperty() count!: number;
}

export class PolicyFormDto {
  @ApiProperty({ type: [NeedDto], description: '모두 채워야 결정이 끝나요.' }) needs!: NeedDto[];
}

export class PolicyDto extends PolicyFormDto implements Pick<Policy, keyof PolicyDto> {
  @ApiProperty({ enum: TASK_KINDS, enumName: 'TaskKind' }) kind!: TaskKind;
}

export class QuorumFormDto {
  @ApiProperty() count!: number;
}

export class TeamDto implements Pick<TeamResponse, keyof TeamDto> {
  @ApiProperty({ type: [RoleDto] }) roles!: RoleDto[];
  @ApiProperty({ type: [MemberDto] }) members!: MemberDto[];
  @ApiProperty({ type: [PolicyDto] }) policies!: PolicyDto[];
  @ApiProperty({ description: '아이디어에 참여자가 이만큼 모여야 컨펌할 수 있어요.' }) ideaQuorum!: number;
  @ApiProperty({ description: '지금 쓰고 있는 사람의 id예요.' }) me!: string;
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
