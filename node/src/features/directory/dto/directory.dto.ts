import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import type {
  ArchivedProjectResponse,
  DestinationResponse,
  DirectoryOrganizationResponse,
  DirectoryResponse,
  NewWorkspaceResponse,
  ProjectResponse,
  WorkspaceResponse,
} from '../interfaces/directory-response.interface.js';

export class FolderFormDto {
  @ApiProperty({ description: '앱 저장소의 절대 경로예요. 이미 맡은 폴더면 나머지는 쓰지 않아요.' })
  folder!: string;
  @ApiPropertyOptional({ description: '프로젝트를 둘 워크스페이스의 id예요. 없으면 처음 만든 곳에 둬요.' })
  workspace?: string;
  @ApiPropertyOptional({ description: '없으면 폴더의 이름이에요.' }) name?: string;
  @ApiPropertyOptional({ description: '초대한 사람만 있는 줄 아는지예요. 없으면 초대한 사람만 알아요.' })
  private?: boolean;
}

export class MoveFormDto {
  @ApiProperty({ description: '`destinations`에서 고른 워크스페이스의 id예요.' }) workspace!: string;
}

export class ProjectFormDto {
  @ApiProperty() name!: string;
  @ApiProperty({
    description: '초대한 사람만 있는 줄 아는지예요. 아니면 워크스페이스의 구성원이 보고 들어와요.',
  })
  private!: boolean;
}

export class DestinationDto implements Pick<DestinationResponse, keyof DestinationDto> {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
}

export class ProjectDto extends ProjectFormDto implements Pick<ProjectResponse, keyof ProjectDto> {
  @ApiProperty() id!: string;
  @ApiPropertyOptional({ description: '이름과 누가 볼 수 있는지를 내가 바꿀 수 없는 까닭이에요.' })
  locked?: string;
  @ApiProperty({ description: '내가 보관할 수 있는지예요.' }) archivable!: boolean;
  @ApiProperty({
    type: [DestinationDto],
    description: '내가 이 프로젝트를 옮길 수 있는 다른 워크스페이스예요. 없으면 비어 있어요.',
  })
  destinations!: DestinationDto[];
  @ApiProperty({ description: '내가 이 프로젝트의 알림을 껐는지예요.' }) muted!: boolean;
  @ApiPropertyOptional({ description: '지금 이 프로젝트로 일할 수 없는 까닭이에요.' }) problem?: string;
}

export class ArchivedProjectDto
  extends PickType(ProjectDto, ['id', 'name'])
  implements Pick<ArchivedProjectResponse, keyof ArchivedProjectDto> {}

export class WorkspaceDto implements Pick<WorkspaceResponse, keyof WorkspaceDto> {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({
    description:
      '프로젝트를 오가는 화면을 보일지예요. 프로젝트 하나만 쓰고 더 갈 곳도 되살릴 것도 없는 사람에게는 워크스페이스를 드러내지 않아요.',
  })
  showsProjects!: boolean;
  @ApiProperty({ type: [ProjectDto], description: '내가 들어간 프로젝트예요.' }) projects!: ProjectDto[];
  @ApiProperty({
    description: '둘러보면 새로 들어가거나 관리자로 들어가거나 되살릴 프로젝트가 있는지예요.',
  })
  browsable!: boolean;
  @ApiProperty({
    type: [ArchivedProjectDto],
    description: '보관한 것 가운데 내가 되살릴 수 있는 프로젝트예요.',
  })
  archived!: ArchivedProjectDto[];
  @ApiProperty({ description: '워크스페이스에는 없고 초대받은 프로젝트만 보는지예요.' }) guest!: boolean;
  @ApiProperty({
    description: '여기에 앱의 폴더를 열어 프로젝트를 더할 수 있는지예요. 서버를 띄운 사람만 더해요.',
  })
  opensFolders!: boolean;
}

export class DirectoryOrganizationDto implements Pick<
  DirectoryOrganizationResponse,
  keyof DirectoryOrganizationDto
> {
  @ApiPropertyOptional({ description: '내가 이름과 사람을 다루는 조직일 때만 있어요.' }) id?: string;
  @ApiProperty() title!: string;
}

export class NewWorkspaceDto implements Pick<NewWorkspaceResponse, keyof NewWorkspaceDto> {
  @ApiProperty({ description: '조직에 아직 이름이 없어서 조직의 이름도 함께 물어야 하는지예요.' })
  asksOrganization!: boolean;
}

export class DirectoryDto implements Pick<DirectoryResponse, keyof DirectoryDto> {
  @ApiPropertyOptional({ description: '이름을 정하기 전에는 없어요.' })
  organization?: DirectoryOrganizationDto;
  @ApiPropertyOptional({ description: '내가 워크스페이스를 만들 수 있을 때만 있어요.' })
  newWorkspace?: NewWorkspaceDto;
  @ApiProperty({ type: [WorkspaceDto] }) workspaces!: WorkspaceDto[];
  @ApiPropertyOptional({
    description:
      '갈 수 있는 곳이 들어가 있는 프로젝트 하나뿐이면 그 프로젝트의 id예요. 고르게 하지 않고 바로 열어요.',
  })
  only?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<DestinationDto, DestinationResponse>,
  Covers<ProjectDto, ProjectResponse>,
  Covers<ArchivedProjectDto, ArchivedProjectResponse>,
  Covers<WorkspaceDto, WorkspaceResponse>,
  Covers<DirectoryOrganizationDto, DirectoryOrganizationResponse>,
  Covers<NewWorkspaceDto, NewWorkspaceResponse>,
  Covers<DirectoryDto, DirectoryResponse>,
] = [true, true, true, true, true, true, true];
