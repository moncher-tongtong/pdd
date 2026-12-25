import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SWITCHES } from '../../feature-switch/constants/feature-switch.constant.js';
import type { SwitchId } from '../../feature-switch/entities/feature-switch.entity.js';
import { AUDIT_ACTIONS } from '../constants/admin.constant.js';
import type {
  AdminOrganization,
  AdminPerson,
  AdminSwitch,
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

/** 어느 조직인지 이름까지 함께 알려요. */
export class NamedOrganizationDto {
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
  @ApiProperty({ type: [NamedOrganizationDto] }) organizations!: NamedOrganizationDto[];
  @ApiPropertyOptional({ type: SuspensionDto, description: '멈추지 않았으면 없어요.' })
  suspended?: SuspensionDto;
}

export class SwitchOverrideDto implements Pick<AdminSwitch['overrides'][number], keyof SwitchOverrideDto> {
  @ApiProperty() organization!: NamedOrganizationDto;
  @ApiProperty() isOn!: boolean;
}

export class AdminSwitchDto implements Pick<AdminSwitch, keyof AdminSwitchDto> {
  @ApiProperty({ enum: Object.keys(SWITCHES), enumName: 'SwitchId' }) id!: SwitchId;
  @ApiProperty() label!: string;
  @ApiProperty({ description: '켜 두면 고객이 무엇을 할 수 있는지예요.' }) guide!: string;
  @ApiProperty({ description: '따로 정하지 않은 조직에서 쓸 수 있는지예요.' }) isOn!: boolean;
  @ApiProperty({ type: [SwitchOverrideDto], description: '따로 정한 조직이에요. 먼저 만든 것부터예요.' })
  overrides!: SwitchOverrideDto[];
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

export class SwitchFormDto {
  @ApiProperty() isOn!: boolean;
  @ApiProperty({ description: '운영자끼리만 보는 까닭이에요.' }) reason!: string;
}

export class OrganizationSwitchFormDto {
  @ApiProperty({ type: Boolean, nullable: true, description: '`null`이면 따로 정한 것을 거둬요.' })
  isOn!: boolean | null;
  @ApiProperty({ description: '운영자끼리만 보는 까닭이에요.' }) reason!: string;
}

export class AuditDto implements Pick<Audit, keyof AuditDto> {
  @ApiProperty() id!: number;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) at!: number;
  @ApiProperty({ description: '바꾼 운영자가 GitHub에서 쓰던 이름이에요.' }) operator!: string;
  @ApiProperty({ enum: AUDIT_ACTIONS, enumName: 'AuditAction' }) action!: AuditAction;
  @ApiProperty({
    description: '바꾼 조직이나 사람의 id예요. 모두에게 바꾼 기능이면 그 기능의 id예요.',
  })
  target!: string;
  @ApiProperty({
    description:
      '그때의 조직 이름이나 GitHub에서 쓰던 이름이에요. 기능이면 `AI 구현 · 전체 조직 · 끔`처럼 누구에게 어떻게 바꿨는지까지예요. 지운 사람의 것은 비어 있어요.',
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
  Covers<SwitchOverrideDto, AdminSwitch['overrides'][number]>,
  Covers<AdminSwitchDto, AdminSwitch>,
  Covers<AuditDto, Audit>,
] = [true, true, true, true, true, true];
