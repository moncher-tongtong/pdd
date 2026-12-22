import type { CodeStructure } from '../entities/code-structure.entity.js';

/** 스캐너가 마지막으로 보낸 코드 구조를 두는 곳이에요. 어디에 둘지는 구현이 정해요. */
export abstract class CodeStructureRepository {
  abstract save(structure: CodeStructure): void;
  /** 아직 받지 못했으면 없어요. */
  abstract find(): CodeStructure | undefined;
}
