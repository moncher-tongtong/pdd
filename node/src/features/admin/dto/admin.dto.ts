import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AUDIT_ACTIONS } from '../constants/admin.constant.js';
import type {
  AdminOrganization,
  AdminPerson,
  Audit,
  AuditAction,
  Operator,
  Suspension,
} from '../entities/admin.entity.js';

export class OperatorDto implements Pick<Operator, keyof OperatorDto> {
  @ApiProperty({ description: 'GitHub에서 쓰는 이름이에요.' }) login!: string;
}

export class SuspensionDto implements Pick<Suspension, keyof SuspensionDto> {
  @ApiProperty({ description: '멈춘 때예요. 1970년부터 센 초예요.' }) at!: number;
  @ApiProperty({ description: '운영자끼리만 보는 까닭이에요.' }) reason!: string;
}

export class AdminOrganizationDto implements Pick<AdminOrganization, keyof AdminOrganizationDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
  @ApiProperty({ description: '워크스페이스의 수예요.' }) workspaces!: number;
  @ApiProperty({ description: '프로젝트의 수예요. 보관한 것까지예요.' }) projects!: number;
  @ApiProperty({ description: '로그인한 적이 있는 사람의 수예요.' }) people!: number;
  @ApiProperty({ type: [String], description: '관리자가 GitHub에서 쓰는 이름이에요.' }) managers!: string[];
  @ApiPropertyOptional({
    description:
      '여기 있는 사람 가운데 누구든 마지막으로 서비스를 쓴 때예요. 1970년부터 센 초이고, 아무도 쓰지 않았으면 없어요.',
  })
  lastUsedAt?: number;
  @ApiPropertyOptional({ type: SuspensionDto, description: '멈추지 않았으면 없어요.' })
  suspended?: SuspensionDto;
}

/** 사람이 들어가 있는 조직이에요. */
export class SeatedOrganizationDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class AdminPersonDto implements Pick<AdminPerson, keyof AdminPersonDto> {
  @ApiProperty() id!: string;
  @ApiProperty({ description: 'GitHub에서 쓰는 이름이에요.' }) login!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) createdAt!: number;
  @ApiPropertyOptional({
    description: '1970년부터 센 초이고, 로그인을 마치지 않았으면 없어요.',
  })
  lastSeenAt?: number;
  @ApiProperty({ type: [SeatedOrganizationDto] }) organizations!: SeatedOrganizationDto[];
  @ApiPropertyOptional({ type: SuspensionDto, description: '멈추지 않았으면 없어요.' })
  suspended?: SuspensionDto;
}

export class SuspensionFormDto {
  @ApiProperty({ description: '멈추면 true, 되살리면 false예요.' }) suspended!: boolean;
  @ApiProperty({ description: '운영자끼리만 보는 까닭이에요.' }) reason!: string;
}

export class OrganizationDeletionFormDto {
  @ApiProperty({ description: '지울 조직의 이름을 그대로 적어요.' }) name!: string;
  @ApiProperty({ description: '운영자끼리만 보는 까닭이에요.' }) reason!: string;
}

export class PersonDeletionFormDto {
  @ApiProperty({ description: '지울 사람이 GitHub에서 쓰는 이름을 그대로 적어요.' }) login!: string;
  @ApiProperty({ description: '운영자끼리만 보는 까닭이에요.' }) reason!: string;
}

export class AuditDto implements Pick<Audit, keyof AuditDto> {
  @ApiProperty() id!: number;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) at!: number;
  @ApiProperty({ description: '바꾼 운영자가 GitHub에서 쓰던 이름이에요.' }) operator!: string;
  @ApiProperty({ enum: AUDIT_ACTIONS, enumName: 'AuditAction' }) action!: AuditAction;
  @ApiProperty({ description: '바꾼 조직이나 사람의 id예요.' }) target!: string;
  @ApiProperty({
    description: '그때의 조직 이름이나 GitHub에서 쓰던 이름이에요. 지운 사람의 것은 비어 있어요.',
  })
  label!: string;
  @ApiProperty() reason!: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<SuspensionDto, Suspension>,
  Covers<AdminOrganizationDto, AdminOrganization>,
  Covers<AdminPersonDto, AdminPerson>,
  Covers<AuditDto, Audit>,
] = [true, true, true, true];
