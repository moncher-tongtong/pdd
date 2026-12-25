import {
  postOrganizationDeletion,
  putOrganizationSuspension,
  useGetOrganizations,
  useGetSwitches,
} from './api/admin';
import type { AdminOrganizationDto } from './api/admin';
import { Changes, Retype, retyped } from './Changes';
import { stateText } from './Features';
import { Listing } from './Listing';
import type { Column } from './Listing';
import { STATE } from './Suspension';
import { timeText } from './time';

const COLUMNS: Column<AdminOrganizationDto>[] = [
  { title: '이름', kind: 'name', text: ({ name }) => name },
  { title: '관리자', text: ({ managers }) => managers.join(', ') },
  { title: '워크스페이스', kind: 'count', text: ({ workspaces }) => String(workspaces) },
  { title: '프로젝트', kind: 'count', text: ({ projects }) => String(projects) },
  { title: '사람', kind: 'count', text: ({ people }) => String(people) },
  {
    title: '마지막 사용',
    kind: 'time',
    text: ({ lastUsedAt }) => (lastUsedAt === undefined ? '없음' : timeText(lastUsedAt)),
  },
];

export function Organizations() {
  const { data, error } = useGetOrganizations();
  const { data: switches = [], error: switchesError } = useGetSwitches();
  /** `AI 구현 끔`처럼 이 조직에만 따로 정한 기능이에요. */
  const setApart = ({ id }: AdminOrganizationDto): string =>
    switches
      .flatMap(({ label, overrides }) =>
        overrides
          .filter(({ organization }) => organization.id === id)
          .map(({ isOn }) => `${label} ${stateText(isOn)}`),
      )
      .join(', ');
  return (
    <Listing
      title="조직"
      answer={{ data, error: error ?? switchesError }}
      columns={[
        ...COLUMNS,
        {
          title: '따로 설정한 기능',
          text: setApart,
          cell: (organization) => {
            const features = setApart(organization);
            return features && <a href="#/features">{features}</a>;
          },
        },
        STATE,
      ]}
      changes={(organization) => <OrganizationChanges {...organization} />}
    />
  );
}

function OrganizationChanges({ id, name, suspended }: AdminOrganizationDto) {
  return (
    <Changes
      name={name}
      isSuspended={Boolean(suspended)}
      questions={{
        suspend: {
          title: `${name} 조직의 이용을 정지할까요?`,
          effect:
            '정지를 해제할 때까지 이 조직의 사람은 조직의 이름만 볼 수 있어요. 워크스페이스와 프로젝트는 열지 못해요.',
          send: (reason) => putOrganizationSuspension(id, { suspended: true, reason }),
        },
        restore: {
          title: `${name} 조직의 이용 정지를 해제할까요?`,
          effect:
            '이 조직의 사람이 모든 것을 다시 쓸 수 있어요. 이용 정지로 중단된 구현은 누군가 그 프로젝트를 다시 열면 계속돼요.',
          send: (reason) => putOrganizationSuspension(id, { suspended: false, reason }),
        },
        delete: {
          title: `${name} 조직을 지울까요?`,
          effect: '이 조직의 모든 것이 바로 지워져요. 백업을 복원하는 것 말고는 되돌릴 방법이 없어요.',
          fields: <Retype label="조직의 이름" name={name} />,
          send: (reason, fields) => postOrganizationDeletion(id, { name: retyped(fields), reason }),
        },
      }}
    />
  );
}
