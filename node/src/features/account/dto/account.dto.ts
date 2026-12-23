import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SESSION_STATES } from '../constants/account.constant.js';
import type { AccountForm, SessionState } from '../entities/account.entity.js';
import type { InviteResponse, SessionResponse } from '../interfaces/account-response.interface.js';

export class LoginFormDto {
  @ApiProperty() email!: string;
  @ApiProperty() password!: string;
}

export class AccountFormDto extends LoginFormDto implements Pick<AccountForm, keyof AccountFormDto> {
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ description: '초대받은 사람이 적는 코드예요. 첫 계정은 없이 만들어요.' })
  invite?: string;
}

export class PasswordFormDto {
  @ApiProperty() current!: string;
  @ApiProperty() next!: string;
}

export class SessionDto implements Pick<SessionResponse, keyof SessionDto> {
  @ApiProperty({ enum: SESSION_STATES, enumName: 'SessionState' }) state!: SessionState;
  @ApiProperty({ description: '서버가 맡은 앱 저장소의 폴더 이름이에요.' }) project!: string;
  @ApiPropertyOptional({ description: '로그인한 사람의 이름이에요.' }) name?: string;
  @ApiPropertyOptional({ description: '로그인한 사람의 이메일이에요.' }) email?: string;
}

export class InviteDto implements Pick<InviteResponse, keyof InviteDto> {
  @ApiProperty({ description: '한 번만 보여 줘요.' }) code!: string;
  @ApiProperty({ description: '1970년부터 센 초예요.' }) expiresAt!: number;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<AccountFormDto, AccountForm>,
  Covers<SessionDto, SessionResponse>,
  Covers<InviteDto, InviteResponse>,
] = [true, true, true];
