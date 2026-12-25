/** 원격을 읽고, 잇지 않았거나 실패했으면 까닭을 `notes`에 적고 `undefined`를 돌려줘요. `what`은 "플래그를"처럼 조사까지 붙여 줘요. */
export async function attempt<T>(
  notes: string[],
  what: string,
  read: () => Promise<T | undefined>,
): Promise<T | undefined> {
  try {
    const value = await read();
    if (value === undefined) notes.push(`${what} 읽을 서비스를 연결하지 않았어요`);
    return value;
  } catch (error) {
    notes.push(`${what} 읽지 못했어요 (${(error as Error).message})`);
    return undefined;
  }
}
