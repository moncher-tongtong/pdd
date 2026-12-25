import type { Made } from '../../features/request-build/entities/request-build.entity.js';
import {
  AppWorkspace,
  AppWorkspaces,
} from '../../features/request-build/interfaces/app-workspace.interface.js';
import type {
  MappedCopy,
  Opening,
  PullText,
} from '../../features/request-build/interfaces/app-workspace.interface.js';
import type { Mac } from '../../features/runner/interfaces/mac.interface.js';

/** `person`이 시킨 일을 하는 Mac에 둔 사본이에요. */
export class MacAppWorkspace extends AppWorkspace {
  constructor(
    private readonly mac: Mac,
    private readonly project: string,
    private readonly person: string | undefined,
  ) {
    super();
  }

  open(opening: Opening, signal: AbortSignal): Promise<string[]> {
    return this.mac.call(this.project, 'workspace.open', opening, { person: this.person, signal });
  }

  restore(request: string, signal: AbortSignal): Promise<string[]> {
    return this.mac.call(this.project, 'workspace.restore', { request }, { person: this.person, signal });
  }

  async commit(request: string, message: string, signal: AbortSignal): Promise<void> {
    await this.mac.call(
      this.project,
      'workspace.commit',
      { request, message },
      { person: this.person, signal },
    );
  }

  check(request: string, signal: AbortSignal): Promise<{ problem: string } | MappedCopy> {
    return this.mac.call(this.project, 'workspace.check', { request }, { person: this.person, signal });
  }

  unseen(request: string, rules: string[], signal: AbortSignal): Promise<string[]> {
    return this.mac.call(
      this.project,
      'workspace.unseen',
      { request, rules },
      { person: this.person, signal },
    );
  }

  made(request: string, signal: AbortSignal): Promise<Omit<Made, 'shots'>> {
    return this.mac.call(this.project, 'workspace.made', { request }, { person: this.person, signal });
  }

  shot(request: string, rule: string, signal: AbortSignal): Promise<string | null> {
    return this.mac.call(this.project, 'workspace.shot', { request, rule }, { person: this.person, signal });
  }

  map(request: string, checked: string, signal: AbortSignal): Promise<MappedCopy> {
    return this.mac.call(
      this.project,
      'workspace.map',
      { request, checked },
      { person: this.person, signal },
    );
  }

  propose(request: string, checked: string, text: PullText, signal: AbortSignal): Promise<string | null> {
    return this.mac.call(
      this.project,
      'workspace.propose',
      { request, checked, text },
      { person: this.person, signal },
    );
  }

  merge(request: string, checked: string, signal: AbortSignal): Promise<string | null> {
    return this.mac.call(
      this.project,
      'workspace.merge',
      { request, checked },
      { person: this.person, signal },
    );
  }
}

export class MacAppWorkspaces extends AppWorkspaces {
  constructor(
    private readonly mac: Mac,
    private readonly project: string,
  ) {
    super();
  }

  of(person: string | undefined): AppWorkspace {
    return new MacAppWorkspace(this.mac, this.project, person);
  }
}
