/**
 * 만든 API 코드가 서버를 부를 때 지나는 길이에요.
 *
 * 화면이 어느 주소 아래에 놓여도 그 옆의 서버를 부르도록 주소를 화면에서 본 자리로 바꿔요.
 * 받지 않은 까닭은 서버가 적은 말을 그대로 써요.
 */
export async function http<Data>(url: string, init?: RequestInit): Promise<Data> {
  const response = await fetch(url.replace(/^\//, ''), init);
  if (!response.ok) throw new Error(await reason(response));
  return (response.status === 204 ? undefined : await response.json()) as Data;
}

async function reason(response: Response): Promise<string> {
  const { message } = (await response.json()) as { message: string | string[] };
  return [message].flat().join('\n');
}
