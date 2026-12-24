import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { StoreApp } from '../entities/release.entity.js';
import type { HostKey } from '../interfaces/app-host.interface.js';
import type { StoreKey } from '../interfaces/app-store.interface.js';
import type {
  CurrentRelease,
  PastRelease,
  QueuedFeature,
  ReleasedFeature,
  ReleaseResponse,
  ReleaseSettingResponse,
  StoreState,
} from '../interfaces/release-response.interface.js';

export class ReleasedFeatureDto implements Pick<ReleasedFeature, keyof ReleasedFeatureDto> {
  @ApiProperty() requestId!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ description: '배포를 누르지 않았지만 먼저 합쳐 둬서 함께 나가는지예요.' }) carried!: boolean;
}

export class QueuedFeatureDto implements Pick<QueuedFeature, keyof QueuedFeatureDto> {
  @ApiProperty() requestId!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ description: '배포를 누른 때예요. 1970년부터 센 초예요.' }) at!: number;
  @ApiPropertyOptional({ description: '내가 뺄 수 없는 까닭이에요.' }) locked?: string;
}

export class CurrentReleaseDto implements Pick<CurrentRelease, keyof CurrentReleaseDto> {
  @ApiProperty({ description: '`1.3.0 버전`이나 `서버`예요.' }) name!: string;
  @ApiProperty({ description: '지금 하고 있거나 기다리는 것이에요. 멈췄으면 그 까닭이에요.' }) text!: string;
  @ApiProperty({ description: '사람이 다시 시켜야 하는지예요.' }) stuck!: boolean;
  @ApiProperty({ description: '지금 단계에 들어섰거나 멈춘 때예요. 1970년부터 센 초예요.' }) since!: number;
  @ApiProperty({ type: [ReleasedFeatureDto] }) features!: ReleasedFeatureDto[];
  @ApiPropertyOptional({ description: '내가 다시 제출할 수 없는 까닭이에요.' }) locked?: string;
}

export class PastReleaseDto implements Pick<PastRelease, keyof PastReleaseDto> {
  @ApiProperty() name!: string;
  @ApiProperty({ description: '나간 때예요. 1970년부터 센 초예요.' }) at!: number;
  @ApiProperty({ type: [ReleasedFeatureDto] }) features!: ReleasedFeatureDto[];
}

export class StoreStateDto implements Pick<StoreState, keyof StoreStateDto> {
  @ApiProperty({ description: '마지막으로 본 때예요. 1970년부터 센 초예요.' }) at!: number;
  @ApiProperty({ description: '가장 새로운 버전과 그 상태예요.' }) text!: string;
  @ApiPropertyOptional({ description: '읽지 못한 까닭이에요.' }) problem?: string;
}

export class ReleaseDto implements Pick<ReleaseResponse, keyof ReleaseDto> {
  @ApiPropertyOptional({ description: '아직 아무것도 배포할 수 없는 까닭이에요.' }) blocked?: string;
  @ApiPropertyOptional({ type: CurrentReleaseDto, description: 'App Store에 내는 배포예요.' })
  current?: CurrentReleaseDto;
  @ApiPropertyOptional({ type: CurrentReleaseDto, description: '서버만 바뀐 기능의 배포예요.' })
  server?: CurrentReleaseDto;
  @ApiProperty({ type: [QueuedFeatureDto], description: '다음 배포를 기다리는 기능이에요.' })
  queue!: QueuedFeatureDto[];
  @ApiPropertyOptional({ description: '기다리는 기능이 언제 나가는지, 또는 왜 나가지 못하는지예요.' })
  queueNote?: string;
  @ApiProperty({ type: [PastReleaseDto], description: '나중에 나간 것부터예요.' }) past!: PastReleaseDto[];
  @ApiPropertyOptional({ type: StoreStateDto, description: '마지막으로 본 App Store Connect예요.' })
  store?: StoreStateDto;
}

export class StoreAppDto implements Pick<StoreApp, keyof StoreAppDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class StoreKeyFormDto implements Pick<StoreKey, keyof StoreKeyFormDto> {
  @ApiProperty({ description: 'App Store Connect의 issuer ID예요.' }) issuer!: string;
  @ApiProperty({ description: '열쇠의 ID예요.' }) key!: string;
  @ApiProperty({ description: '받은 .p8 파일의 내용이에요. 이은 Mac에만 둬요.' }) secret!: string;
}

export class HostKeyFormDto implements Pick<HostKey, keyof HostKeyFormDto> {
  @ApiProperty({ description: 'Fly.io의 조직을 가리키는 짧은 이름이에요.' }) org!: string;
  @ApiProperty({ description: '그 조직의 토큰이에요. 이은 Mac에만 둬요.' }) token!: string;
}

export class ReleaseSettingFormDto {
  @ApiProperty({ description: 'App Store Connect에 있는 앱의 id예요.' }) app!: string;
  @ApiProperty({ description: "모든 언어의 '이 버전의 새로운 기능'에 적는 글이에요." }) notes!: string;
  @ApiProperty({ description: 'HTTPS처럼 수출 신고를 하지 않아도 되는 암호화만 쓰는지예요.' })
  exempt!: boolean;
}

export class ReleaseSettingDto implements Pick<ReleaseSettingResponse, keyof ReleaseSettingDto> {
  @ApiPropertyOptional({ description: '이은 열쇠의 issuer ID예요. 바꿀 수 있는 사람에게만 알려요.' })
  issuer?: string;
  @ApiPropertyOptional({ description: '이은 열쇠의 ID예요.' }) key?: string;
  @ApiPropertyOptional({ type: StoreAppDto, description: '배포할 앱이에요.' }) app?: StoreAppDto;
  @ApiPropertyOptional() notes?: string;
  @ApiProperty() exempt!: boolean;
  @ApiPropertyOptional({ description: '앱의 서버를 올릴 Fly.io의 조직이에요.' }) org?: string;
  @ApiPropertyOptional({ description: '앱이 부르는 서버의 주소예요. 처음 올리면 생겨요.' }) server?: string;
  @ApiProperty({
    type: [StoreAppDto],
    description: '이은 열쇠로 배포할 수 있는 앱이에요. 바꿀 수 없는 사람에게는 고른 앱만 알려요.',
  })
  apps!: StoreAppDto[];
  @ApiPropertyOptional({ description: 'App Store Connect를 읽지 못한 까닭이에요.' }) problem?: string;
  @ApiPropertyOptional({ description: '내가 바꿀 수 없는 까닭이에요.' }) locked?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<ReleaseDto, ReleaseResponse>,
  Covers<ReleasedFeatureDto, ReleasedFeature>,
  Covers<QueuedFeatureDto, QueuedFeature>,
  Covers<CurrentReleaseDto, CurrentRelease>,
  Covers<PastReleaseDto, PastRelease>,
  Covers<StoreStateDto, StoreState>,
  Covers<StoreAppDto, StoreApp>,
  Covers<StoreKeyFormDto, StoreKey>,
  Covers<HostKeyFormDto, HostKey>,
  Covers<ReleaseSettingDto, ReleaseSettingResponse>,
] = [true, true, true, true, true, true, true, true, true, true];
