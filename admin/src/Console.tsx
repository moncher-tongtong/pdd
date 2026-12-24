import { useAddress } from './address';
import { useDeleteOperator } from './api/admin';
import type { OperatorDto } from './api/admin';
import { Audits } from './Audits';
import { Features } from './Features';
import { Organizations } from './Organizations';
import { People } from './People';

const SCREENS = [
  { address: '#/organizations', title: '조직', Screen: Organizations },
  { address: '#/people', title: '사람', Screen: People },
  { address: '#/features', title: '기능', Screen: Features },
  { address: '#/audit', title: '기록', Screen: Audits },
];

export function Console({ operator }: { operator: OperatorDto }) {
  const now = useAddress();
  const { mutate: signOut, isPending } = useDeleteOperator();
  const shown = SCREENS.find(({ address }) => address === now) ?? SCREENS[0];
  return (
    <>
      <header>
        <strong>Nod 운영</strong>
        <nav aria-label="화면">
          {SCREENS.map(({ address, title }) => (
            <a key={address} href={address} aria-current={address === shown.address ? 'page' : undefined}>
              {title}
            </a>
          ))}
        </nav>
        <span className="operator">{operator.login}</span>
        <button disabled={isPending} onClick={() => signOut()}>
          로그아웃
        </button>
      </header>
      <main>
        <shown.Screen />
      </main>
    </>
  );
}
