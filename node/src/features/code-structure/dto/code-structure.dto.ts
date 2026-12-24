import { ApiProperty } from '@nestjs/swagger';
import type { Place, Signal } from '../entities/code-structure.entity.js';

export class PlaceDto implements Pick<Place, keyof PlaceDto> {
  @ApiProperty() file!: string;
  @ApiProperty({ minimum: 1 }) line!: number;
}

export class SignalDto implements Pick<Signal, keyof SignalDto> {
  @ApiProperty({ description: '코드에서 부르는 이름이에요.' }) name!: string;
  @ApiProperty({ description: '원격에서 쓰는 키예요.' }) key!: string;
  @ApiProperty({ type: [PlaceDto], description: '코드에서 쓴 곳이에요.' }) uses!: PlaceDto[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [Covers<PlaceDto, Place>, Covers<SignalDto, Signal>] = [true, true];
