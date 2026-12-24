import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Person } from '../entities/account.entity.js';
import type {
  AcceptanceResponse,
  AccountResponse,
  InviteResponse,
  SessionResponse,
} from '../interfaces/account-response.interface.js';

export class SignInFormDto {
  @ApiProperty({ description: '`pdd://signed-in`으로 받은 코드예요.' }) code!: string;
  @ApiProperty({ description: '로그인을 시작할 때 보낸 `challenge`를 만든 값이에요.' }) verifier!: string;
}

export class PersonDto implements Pick<Person, keyof PersonDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ description: 'GitHub에서 쓰는 이름이에요. 아직 로그인한 적이 없으면 없어요.' })
  login?: string;
}

export class PersonFormDto {
  @ApiProperty() name!: string;
}

export class CodeFormDto {
  @ApiProperty({ description: '받은 초대 코드예요.' }) code!: string;
}

export class MeDto implements Pick<Required<Person>, keyof MeDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ description: 'GitHub에서 쓰는 이름이에요.' }) login!: string;
}

export class SessionDto implements Pick<SessionResponse, keyof SessionDto> {
  @ApiPropertyOptional({ description: '로그인한 사람이에요. 로그인하지 않았으면 없어요.' }) me?: MeDto;
}

/** 사람을 보여 주는 화면마다 그 사람의 계정도 함께 내놓아요. */
export class AccountDto implements Pick<AccountResponse, keyof AccountDto> {
  @ApiProperty({ description: '로그인한 적이 있는지예요.' }) opened!: boolean;
  @ApiPropertyOptional({
    description: '아직 쓰지 않은 초대 코드를 쓸 수 있는 때예요. 1970년부터 센 초예요.',
  })
  invitedUntil?: number;
  @ApiPropertyOptional({ description: '이 사람에게 초대 코드를 만들어 줄 수 없는 까닭이에요.' })
  blocked?: string;
  @ApiPropertyOptional({ description: '운영자가 멈춰서 로그인하지 못하는 사람인지예요. 아니면 없어요.' })
  suspended?: boolean;
}

export class InviteDto implements Pick<InviteResponse, keyof InviteDto> {
  @ApiProperty({ description: '한 번만 보여 줘요.' }) code!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) expiresAt!: number;
}

export class AcceptanceDto implements Pick<AcceptanceResponse, keyof AcceptanceDto> {
  @ApiPropertyOptional({
    description:
      '들어간 프로젝트예요. 여럿이면 보관하지 않은 것부터 고르고, 워크스페이스에만 들어갔으면 없어요.',
  })
  project?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<PersonDto, Person>,
  Covers<MeDto, Person>,
  Covers<SessionDto, SessionResponse>,
  Covers<AccountDto, AccountResponse>,
  Covers<InviteDto, InviteResponse>,
  Covers<AcceptanceDto, AcceptanceResponse>,
] = [true, true, true, true, true, true];
