import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SESSION_STATES } from '../constants/account.constant.js';
import type { AccountForm, Person, SessionState } from '../entities/account.entity.js';
import type {
  AcceptanceResponse,
  AccountResponse,
  InviteResponse,
  SessionResponse,
} from '../interfaces/account-response.interface.js';

export class LoginFormDto {
  @ApiProperty() email!: string;
  @ApiProperty() password!: string;
}

export class AccountFormDto extends LoginFormDto implements Pick<AccountForm, keyof AccountFormDto> {
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ description: '초대받은 사람이 적는 코드예요. 첫 계정은 없이 만들어요.' })
  invite?: string;
}

export class PersonDto implements Pick<Person, keyof PersonDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ description: '이 주소로 로그인해요. 계정을 만들기 전이면 없어요.' }) email?: string;
}

export class PersonFormDto {
  @ApiProperty() name!: string;
  @ApiProperty() email!: string;
}

export class CodeFormDto {
  @ApiProperty({ description: '받은 초대 코드예요.' }) code!: string;
}

export class PasswordFormDto {
  @ApiProperty() current!: string;
  @ApiProperty() next!: string;
}

export class SessionDto implements Pick<SessionResponse, keyof SessionDto> {
  @ApiProperty({ enum: SESSION_STATES, enumName: 'SessionState' }) state!: SessionState;
  @ApiProperty({ description: '서버가 떠 있는 컴퓨터의 이름이에요.' }) server!: string;
  @ApiPropertyOptional({ description: '로그인한 사람의 id예요.' }) member?: string;
  @ApiPropertyOptional({ description: '로그인한 사람의 이름이에요.' }) name?: string;
  @ApiPropertyOptional({ description: '로그인한 사람의 이메일이에요.' }) email?: string;
}

/** 사람을 보여 주는 화면마다 그 사람의 계정도 함께 내놓아요. */
export class AccountDto implements Pick<AccountResponse, keyof AccountDto> {
  @ApiProperty({ description: '계정을 만들었는지예요.' }) opened!: boolean;
  @ApiPropertyOptional({
    description: '아직 쓰지 않은 초대 코드를 쓸 수 있는 때예요. 1970년부터 센 초예요.',
  })
  invitedUntil?: number;
  @ApiPropertyOptional({ description: '이 사람에게 초대 코드를 만들어 줄 수 없는 까닭이에요.' })
  blocked?: string;
}

export class InviteDto implements Pick<InviteResponse, keyof InviteDto> {
  @ApiProperty({ description: '한 번만 보여 줘요.' }) code!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) expiresAt!: number;
}

export class AcceptanceDto implements Pick<AcceptanceResponse, keyof AcceptanceDto> {
  @ApiPropertyOptional({
    description: '들어간 프로젝트예요. 여럿이면 처음 것이고, 워크스페이스에만 들어갔으면 없어요.',
  })
  project?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<AccountFormDto, AccountForm>,
  Covers<PersonDto, Person>,
  Covers<SessionDto, SessionResponse>,
  Covers<AccountDto, AccountResponse>,
  Covers<InviteDto, InviteResponse>,
  Covers<AcceptanceDto, AcceptanceResponse>,
] = [true, true, true, true, true, true];
