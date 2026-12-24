import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { AppWorkspace } from '../../features/request-build/interfaces/app-workspace.interface.js';
import { CodeScanner } from '../../features/code-structure/interfaces/code-scanner.interface.js';
import { Place } from '../../place.js';
import { GitAppWorkspace } from './git-app-workspace.js';
import { MiseCodeScanner } from './mise-code-scanner.js';

@Module({
  providers: [
    {
      provide: AppWorkspace,
      inject: [Place],
      useFactory: ({ folder, data }: Place) => new GitAppWorkspace(folder, join(data, 'builds')),
    },
    { provide: CodeScanner, inject: [Place], useFactory: ({ folder }: Place) => new MiseCodeScanner(folder) },
  ],
  exports: [AppWorkspace, CodeScanner],
})
export class WorkspaceModule {}
