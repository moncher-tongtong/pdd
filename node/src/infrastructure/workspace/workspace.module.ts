import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { Module } from '@nestjs/common';
import { AppWorkspace } from '../../features/request-build/interfaces/app-workspace.interface.js';
import { CodeScanner } from '../../features/code-structure/interfaces/code-scanner.interface.js';
import { GitAppWorkspace } from './git-app-workspace.js';
import { MiseCodeScanner } from './mise-code-scanner.js';

/** 서버를 띄운 폴더를 앱 저장소로 봐요. 사본은 스캐너와 Xcode가 함께 읽지 않게 앱 폴더 밖에 둬요. */
@Module({
  providers: [
    {
      provide: AppWorkspace,
      useFactory: () => {
        const app = process.cwd();
        return new GitAppWorkspace(app, join(homedir(), '.pdd', basename(app), 'builds'));
      },
    },
    { provide: CodeScanner, useFactory: () => new MiseCodeScanner(process.cwd()) },
  ],
  exports: [AppWorkspace, CodeScanner],
})
export class WorkspaceModule {}
