import { Module } from '@nestjs/common';
import { DirectoryModule } from '../directory/directory.module.js';
import { ArchiveController } from './archive.controller.js';
import { ArchiveService } from './archive.service.js';

/** 다 쓴 프로젝트를 보관해요. */
@Module({ imports: [DirectoryModule], controllers: [ArchiveController], providers: [ArchiveService] })
export class ArchiveModule {}
