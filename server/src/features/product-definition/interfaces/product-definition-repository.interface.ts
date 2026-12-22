/** 사람이 마지막으로 보낸 제품 정의를 두는 곳이에요. 깨진 정의도 그대로 둬서 모양을 모르는 채로 들고 있어요. */
export abstract class ProductDefinitionRepository {
  abstract save(value: unknown): void;
  /** 아직 받지 못했으면 없어요. */
  abstract find(): { value: unknown } | undefined;
}
