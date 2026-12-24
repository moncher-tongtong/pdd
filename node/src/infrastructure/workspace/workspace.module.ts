import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { AppWorkspace } from '../../features/request-build/interfaces/app-workspace.interface.js';
import { CodeScanner } from '../../features/code-structure/interfaces/code-scanner.interface.js';
import { Place } from '../../place.js';
import { GitAppWorkspace } from './git-app-workspace.js';
import { MiseCodeScanner } from './mise-code-scanner.js';

/** 요청마다의 사본을 모아 두는 폴더예요. */
export const copiesIn = ({ data }: Place): string => join(data, 'builds');

@Module({
  providers: [
    {
      provide: AppWorkspace,
      inject: [Place],
      useFactory: (place: Place) => new GitAppWorkspace(place.folder, copiesIn(place)),
    },
    { provide: CodeScanner, inject: [Place], useFactory: ({ folder }: Place) => new MiseCodeScanner(folder) },
  ],
  exports: [AppWorkspace, CodeScanner],
})
export class WorkspaceModule {}
