import { Injectable } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';
import { shapeErrors } from '../../utils/shape.util.js';
import { CODE_STRUCTURE_SPECS, RESCAN_MILLISECONDS } from './constants/code-structure.constant.js';
import type { CodeStructure } from './entities/code-structure.entity.js';
import { CodeScanner } from './interfaces/code-scanner.interface.js';
import { CodeStructureRepository } from './interfaces/code-structure-repository.interface.js';

/** 스캐너가 보낸 코드 구조를 검사해 받아 두고 내줘요. */
@Injectable()
export class CodeStructureService implements OnModuleDestroy {
  /** 새 구조를 받거나, 스캐너가 멈추면 알려요. */
  readonly changes = new Subject<void>();
  /** 스캐너가 멈춘 까닭이에요. 다시 띄워서 구조를 받으면 없어져요. */
  problem?: string;

  private readonly closed = new AbortController();

  constructor(
    private readonly codeStructureRepository: CodeStructureRepository,
    private readonly codeScanner: CodeScanner,
  ) {}

  /** 프로젝트의 앱을 닫을 때까지 스캐너를 띄워 두고, 멈추면 다시 띄워요. */
  async scan(server: string): Promise<void> {
    const { signal } = this.closed;
    while (!signal.aborted) {
      const problem = await this.codeScanner.watch(server, signal);
      if (signal.aborted) return;
      this.problem = `스캐너가 멈췄어요. ${problem}`;
      this.changes.next();
      await new Promise((resolve) => setTimeout(resolve, RESCAN_MILLISECONDS).unref());
    }
  }

  onModuleDestroy(): void {
    this.closed.abort();
  }

  /**
   * 약속한 모양이 아니면 받지 않고 틀린 곳을 돌려줘요. 받았으면 빈 목록이에요.
   *
   * 플랫폼마다 스캐너가 달라도 이 검사를 통과해야 받아요.
   */
  receive(value: unknown): string[] {
    const errors = this.errors(value);
    if (errors.length) return errors;
    this.problem = undefined;
    this.codeStructureRepository.save(value as CodeStructure);
    this.changes.next();
    return [];
  }

  /** 아직 받지 못했으면 없어요. */
  find(): CodeStructure | undefined {
    return this.codeStructureRepository.find();
  }

  private errors(value: unknown): string[] {
    const errors = shapeErrors(value, CODE_STRUCTURE_SPECS, 'structure', '$');
    if (errors.length) return errors;
    const { nodes, links } = value as CodeStructure;
    const seen = new Set<string>();
    nodes.forEach((node, i) => {
      if (seen.has(node.anchor)) errors.push(`$.nodes[${i}] (${node.anchor}): 같은 anchor가 앞에 있어요`);
      if (node.parent !== undefined && !seen.has(node.parent)) {
        errors.push(`$.nodes[${i}] (${node.anchor}): parent는 앞에 나온 노드여야 해요 (${node.parent})`);
      }
      seen.add(node.anchor);
    });
    links.forEach((link, i) => {
      for (const end of [link.from, link.to]) {
        if (!seen.has(end)) errors.push(`$.links[${i}]: nodes에 없는 anchor예요 (${end})`);
      }
    });
    return errors;
  }
}
