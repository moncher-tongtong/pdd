import type { Made } from '../../features/request-build/entities/request-build.entity.js';
import { AppWorkspace } from '../../features/request-build/interfaces/app-workspace.interface.js';
import type {
  MappedCopy,
  Opening,
  PullText,
} from '../../features/request-build/interfaces/app-workspace.interface.js';
import type { Mac } from '../../features/runner/interfaces/mac.interface.js';

/** 프로젝트에 이은 Mac에 둔 사본이에요. */
export class MacAppWorkspace extends AppWorkspace {
  constructor(
    private readonly mac: Mac,
    private readonly project: string,
  ) {
    super();
  }

  open(opening: Opening, signal: AbortSignal): Promise<string[]> {
    return this.mac.call(this.project, 'workspace.open', opening, { signal });
  }

  restore(request: string, signal: AbortSignal): Promise<string[]> {
    return this.mac.call(this.project, 'workspace.restore', { request }, { signal });
  }

  async commit(request: string, message: string, signal: AbortSignal): Promise<void> {
    await this.mac.call(this.project, 'workspace.commit', { request, message }, { signal });
  }

  check(request: string, signal: AbortSignal): Promise<{ problem: string } | MappedCopy> {
    return this.mac.call(this.project, 'workspace.check', { request }, { signal });
  }

  unseen(request: string, rules: string[], signal: AbortSignal): Promise<string[]> {
    return this.mac.call(this.project, 'workspace.unseen', { request, rules }, { signal });
  }

  made(request: string, signal: AbortSignal): Promise<Omit<Made, 'shots'>> {
    return this.mac.call(this.project, 'workspace.made', { request }, { signal });
  }

  shot(request: string, rule: string, signal: AbortSignal): Promise<string | null> {
    return this.mac.call(this.project, 'workspace.shot', { request, rule }, { signal });
  }

  map(request: string, checked: string, signal: AbortSignal): Promise<MappedCopy> {
    return this.mac.call(this.project, 'workspace.map', { request, checked }, { signal });
  }

  propose(request: string, checked: string, text: PullText, signal: AbortSignal): Promise<string | null> {
    return this.mac.call(this.project, 'workspace.propose', { request, checked, text }, { signal });
  }

  merge(request: string, checked: string, signal: AbortSignal): Promise<string | null> {
    return this.mac.call(this.project, 'workspace.merge', { request, checked }, { signal });
  }
}
