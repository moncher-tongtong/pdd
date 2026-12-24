import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  DirectoryResponse,
  ProjectResponse,
  WorkspaceResponse,
} from '../interfaces/directory-response.interface.js';

export class FolderFormDto {
  @ApiProperty({ description: '앱 저장소의 절대 경로예요.' }) folder!: string;
}

export class ProjectDto implements Pick<ProjectResponse, keyof ProjectDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ description: '지금 이 프로젝트로 일할 수 없는 까닭이에요.' }) problem?: string;
}

export class WorkspaceDto implements Pick<WorkspaceResponse, keyof WorkspaceDto> {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: [ProjectDto], description: '내가 들어간 프로젝트예요.' }) projects!: ProjectDto[];
}

export class DirectoryDto implements Pick<DirectoryResponse, keyof DirectoryDto> {
  @ApiProperty({ type: [WorkspaceDto] }) workspaces!: WorkspaceDto[];
  @ApiPropertyOptional({
    description: '들어간 프로젝트가 하나뿐이면 그 프로젝트의 id예요. 고르게 하지 않고 바로 열어요.',
  })
  only?: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<ProjectDto, ProjectResponse>,
  Covers<WorkspaceDto, WorkspaceResponse>,
  Covers<DirectoryDto, DirectoryResponse>,
] = [true, true, true];
