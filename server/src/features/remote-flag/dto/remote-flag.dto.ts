import { ApiProperty } from '@nestjs/swagger';
import { FLAG_STATES } from '../constants/remote-flag.constant.js';
import type { FlagState, FlagsResponse } from '../interfaces/remote-flag-response.interface.js';

export class FlagReadingDto implements Pick<FlagsResponse['flags'][number], keyof FlagReadingDto> {
  @ApiProperty() key!: string;
  @ApiProperty({ enum: FLAG_STATES, enumName: 'FlagState' }) state!: FlagState;
}

export class FlagsDto implements Pick<FlagsResponse, keyof FlagsDto> {
  @ApiProperty({ type: [FlagReadingDto] }) flags!: FlagReadingDto[];
  @ApiProperty({ type: [String], description: '원격에는 있지만 코드에서 쓰지 않는 플래그예요.' })
  stale!: string[];
  @ApiProperty({ type: [String], description: '원격을 잇지 않았거나 읽지 못한 까닭이에요.' })
  notes!: string[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<FlagReadingDto, FlagsResponse['flags'][number]>,
  Covers<FlagsDto, FlagsResponse>,
] = [true, true];
