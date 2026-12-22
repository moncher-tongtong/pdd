import { ApiProperty } from '@nestjs/swagger';
import type { MetricsResponse } from '../interfaces/event-metric-response.interface.js';

export class MetricDto implements Pick<
  MetricsResponse['events'][number]['metrics'][number],
  keyof MetricDto
> {
  @ApiProperty() label!: string;
  @ApiProperty() value!: number;
}

export class EventReadingDto implements Pick<MetricsResponse['events'][number], keyof EventReadingDto> {
  @ApiProperty() key!: string;
  @ApiProperty({ type: [MetricDto] }) metrics!: MetricDto[];
}

export class MetricsDto implements Pick<MetricsResponse, keyof MetricsDto> {
  @ApiProperty({ type: [EventReadingDto] }) events!: EventReadingDto[];
  @ApiProperty({ type: [String], description: '원격을 잇지 않았거나 읽지 못한 까닭이에요.' })
  notes!: string[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<MetricDto, MetricsResponse['events'][number]['metrics'][number]>,
  Covers<EventReadingDto, MetricsResponse['events'][number]>,
  Covers<MetricsDto, MetricsResponse>,
] = [true, true, true];
