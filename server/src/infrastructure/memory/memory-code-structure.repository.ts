import { Injectable } from '@nestjs/common';
import type { CodeStructure } from '../../features/code-structure/entities/code-structure.entity.js';
import { CodeStructureRepository } from '../../features/code-structure/interfaces/code-structure-repository.interface.js';

/** 스캐너가 마지막으로 보낸 코드 구조를 메모리에 들고 있어요. */
@Injectable()
export class MemoryCodeStructureRepository extends CodeStructureRepository {
  private saved?: CodeStructure;

  save(structure: CodeStructure): void {
    this.saved = structure;
  }

  find(): CodeStructure | undefined {
    return this.saved;
  }
}
