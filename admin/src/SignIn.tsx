export function SignedOut() {
  return (
    <main className="entrance">
      <h1>Nod 운영</h1>
      <p>운영자로 등록된 GitHub 계정으로 로그인해 주세요.</p>
      <a className="button primary" href="/sign-in/github">
        GitHub으로 로그인
      </a>
    </main>
  );
}

export function Refused() {
  return (
    <main className="entrance">
      <h1>운영자가 아닌 계정이에요</h1>
      <p>운영자로 등록된 GitHub 계정만 이 화면을 볼 수 있어요.</p>
      <a className="button primary" href="/sign-in/github">
        다른 계정으로 로그인
      </a>
    </main>
  );
}
