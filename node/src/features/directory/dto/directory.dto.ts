import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  DirectoryResponse,
  ProjectResponse,
  WorkspaceResponse,
} from '../interfaces/directory-response.interface.js';

export class FolderFormDto {
  @ApiProperty({ description: '앱 저장소의 절대 경로예요.' }) folder!: string;
}

export class ProjectFormDto {
  @ApiProperty() name!: string;
  @ApiProperty({
    description: '초대한 사람만 있는 줄 아는지예요. 아니면 워크스페이스의 구성원이 보고 들어와요.',
  })
  private!: boolean;
}

export class ProjectDto extends ProjectFormDto implements Pick<ProjectResponse, keyof ProjectDto> {
  @ApiProperty() id!: string;
  @ApiPropertyOptional({ description: '이름과 누가 볼 수 있는지를 내가 바꿀 수 없는 까닭이에요.' })
  locked?: string;
  @ApiPropertyOptional({ description: '지금 이 프로젝트로 일할 수 없는 까닭이에요.' }) problem?: string;
}

export class WorkspaceDto implements Pick<WorkspaceResponse, keyof WorkspaceDto> {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: [ProjectDto], description: '내가 들어간 프로젝트예요.' }) projects!: ProjectDto[];
  @ApiProperty({ description: '새로 들어가거나 관리자로 들어갈 수 있는 프로젝트의 수예요.' }) open!: number;
  @ApiProperty({ description: '워크스페이스에는 없고 초대받은 프로젝트만 보는지예요.' }) guest!: boolean;
}

export class DirectoryDto implements Pick<DirectoryResponse, keyof DirectoryDto> {
  @ApiProperty({ type: [WorkspaceDto] }) workspaces!: WorkspaceDto[];
  @ApiPropertyOptional({
    description:
      '볼 수 있는 프로젝트가 하나뿐이고 거기에 들어가 있으면 그 프로젝트의 id예요. 고르게 하지 않고 바로 열어요.',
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
