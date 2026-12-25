import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ScreenRuleDto } from '../../request-prd/dto/request-prd.dto.js';
import { BUILD_STATES, CHANGE_KINDS, STEP_KINDS } from '../constants/request-build.constant.js';
import type { BuildState, BuildStep, FileChange } from '../entities/request-build.entity.js';
import type {
  BuildChanges,
  MergeForm,
  RequestBuildResponse,
} from '../interfaces/request-build-response.interface.js';

export class BuildDoingDto implements Pick<BuildStep, keyof BuildDoingDto> {
  @ApiProperty({ enum: STEP_KINDS, enumName: 'BuildStepKind' }) kind!: BuildStep['kind'];
  @ApiProperty() text!: string;
}

export class RequestBuildDto implements Pick<RequestBuildResponse, keyof RequestBuildDto> {
  @ApiProperty({ enum: BUILD_STATES, enumName: 'BuildState' }) state!: BuildState;
  @ApiPropertyOptional({ description: '만들거나 합치는 동안 마지막으로 한 일이에요.' }) doing?: BuildDoingDto;
  @ApiPropertyOptional({ description: '만들거나 합치기 시작한 때예요. 1970년부터 센 초예요.' })
  startedAt?: number;
  @ApiProperty() cancelable!: boolean;
  @ApiPropertyOptional({ description: '취소하는 것이 합치기인지예요.' }) cancelingMerge?: boolean;
  @ApiPropertyOptional({ description: '만들지 못했거나 이어 가지 못하는 까닭이에요.' }) problem?: string;
  @ApiPropertyOptional({ description: '만들었지만 아직 `main`에 합치지 않은 까닭이에요.' }) held?: string;
  @ApiPropertyOptional({ description: '내가 만들거나 취소하거나 합칠 수 없는 까닭이에요.' }) locked?: string;
  @ApiPropertyOptional({
    type: [ScreenRuleDto],
    description: '합치기 전에 사람이 화면에서 봐야 하는 규칙이에요.',
  })
  toSee?: ScreenRuleDto[];
  @ApiPropertyOptional({ description: '지금 PRD를 지울 수 없는 까닭이에요.' }) kept?: string;
  @ApiPropertyOptional({ description: '만든 것이 있는 앱 저장소의 브랜치예요.' }) branch?: string;
  @ApiPropertyOptional({ description: '만든 것을 올린 GitHub PR의 주소예요.' }) pull?: string;
  @ApiPropertyOptional({ description: '만든 것의 커밋이에요. 합칠 때 그대로 돌려줘요.' }) head?: string;
}

export class MergeFormDto implements Pick<MergeForm, keyof MergeFormDto> {
  @ApiPropertyOptional({ description: '사람이 본 것의 커밋이에요. 지금 것과 다르면 합치지 않아요.' })
  head?: string;
}

export class BuildStepDto implements Pick<BuildStep, keyof BuildStepDto> {
  @ApiProperty({ description: '1970년부터 센 초예요.' }) at!: number;
  @ApiProperty({ enum: STEP_KINDS, enumName: 'BuildStepKind' }) kind!: BuildStep['kind'];
  @ApiProperty() text!: string;
  @ApiPropertyOptional({ description: '고친 파일에 적은 내용이에요.' }) detail?: string;
}

export class FileChangeDto implements Pick<FileChange, keyof FileChangeDto> {
  @ApiProperty() path!: string;
  @ApiPropertyOptional({ description: '옮긴 파일의 앞선 경로예요.' }) was?: string;
  @ApiProperty({ enum: CHANGE_KINDS, enumName: 'FileChangeKind' }) kind!: FileChange['kind'];
  @ApiProperty() added!: number;
  @ApiProperty() removed!: number;
  @ApiProperty({ description: '줄마다 첫 글자가 `+`, `-`, 빈칸, `@`예요.' }) patch!: string;
}

export class BuildChangesDto implements Pick<BuildChanges, keyof BuildChangesDto> {
  @ApiProperty({ type: 'integer', description: '바뀐 파일의 수예요.' }) count!: number;
  @ApiProperty({ type: 'integer', description: '모든 파일에서 더한 줄이에요.' }) added!: number;
  @ApiProperty({ type: 'integer', description: '모든 파일에서 지운 줄이에요.' }) removed!: number;
  @ApiProperty({ type: [FileChangeDto] }) files!: FileChangeDto[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<RequestBuildDto, RequestBuildResponse>,
  Covers<MergeFormDto, MergeForm>,
  Covers<BuildStepDto, BuildStep>,
  Covers<FileChangeDto, FileChange>,
  Covers<BuildChangesDto, BuildChanges>,
] = [true, true, true, true, true];
