import { ApiProperty } from '@nestjs/swagger';
import type { DirectoryResponse, ProjectResponse } from '../interfaces/directory-response.interface.js';

export class ProjectDto implements Pick<ProjectResponse, keyof ProjectDto> {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class DirectoryDto implements Pick<DirectoryResponse, keyof DirectoryDto> {
  @ApiProperty({ type: [ProjectDto], description: '내가 들어간 프로젝트예요.' }) projects!: ProjectDto[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [Covers<ProjectDto, ProjectResponse>, Covers<DirectoryDto, DirectoryResponse>] = [
  true,
  true,
];
