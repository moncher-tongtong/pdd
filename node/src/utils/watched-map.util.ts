/** 넣고 뺄 때마다 알려요. 저장소에 적지 않는 상태가 바뀐 것을 알리는 일을 빠뜨리지 않게 해요. */
export class WatchedMap<Key, Value> extends Map<Key, Value> {
  constructor(private readonly onChange: () => void) {
    super();
  }

  override set(key: Key, value: Value): this {
    super.set(key, value);
    this.onChange();
    return this;
  }

  override delete(key: Key): boolean {
    const had = super.delete(key);
    if (had) this.onChange();
    return had;
  }
}
