import { postPersonDeletion, putPersonSuspension, useGetPeople } from './api/admin';
import type { AdminPersonDto } from './api/admin';
import { Changes, Retype, retyped } from './Changes';
import { Listing } from './Listing';
import type { Column } from './Listing';
import { STATE } from './Suspension';
import { timeText } from './time';

const COLUMNS: Column<AdminPersonDto>[] = [
  { title: 'GitHub 아이디', kind: 'name', text: ({ login }) => login },
  { title: '이름', text: ({ name }) => name },
  { title: '조직', text: ({ organizations }) => organizations.map(({ name }) => name).join(', ') || '없음' },
  {
    title: '마지막 접속',
    kind: 'time',
    text: ({ lastSeenAt }) => (lastSeenAt === undefined ? '없음' : timeText(lastSeenAt)),
  },
  STATE,
];

export function People() {
  return (
    <Listing
      title="사람"
      answer={useGetPeople()}
      columns={COLUMNS}
      changes={(person) => <PersonChanges {...person} />}
    />
  );
}

function PersonChanges({ id, login, suspended }: AdminPersonDto) {
  return (
    <Changes
      name={login}
      isSuspended={Boolean(suspended)}
      questions={{
        suspend: {
          title: `${login} 계정의 이용을 정지할까요?`,
          effect: '모든 기기에서 바로 로그아웃돼요. 정지를 해제할 때까지 다시 로그인하지 못해요.',
          send: (reason) => putPersonSuspension(id, { suspended: true, reason }),
        },
        restore: {
          title: `${login} 계정의 이용 정지를 해제할까요?`,
          effect: '다시 로그인할 수 있고 들어가 있던 조직도 그대로 쓸 수 있어요.',
          send: (reason) => putPersonSuspension(id, { suspended: false, reason }),
        },
        delete: {
          title: `${login} 계정을 지울까요?`,
          effect:
            '지우면 같은 GitHub 계정으로 다시 가입할 수 있어요. 못 들어오게 하려면 지우지 말고 이용 정지 상태로 둬 주세요.',
          fields: <Retype label="GitHub 아이디" name={login} />,
          send: (reason, fields) => postPersonDeletion(id, { login: retyped(fields), reason }),
        },
      }}
    />
  );
}
