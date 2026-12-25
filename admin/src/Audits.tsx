import { useGetAudit } from './api/admin';
import type { AuditAction, AuditDto } from './api/admin';
import { Listing } from './Listing';
import type { Column } from './Listing';
import { timeText } from './time';

const ACTIONS: Record<AuditAction, string> = {
  'organization.suspend': '조직 이용 정지',
  'organization.restore': '조직 정지 해제',
  'organization.delete': '조직 지우기',
  'person.suspend': '계정 이용 정지',
  'person.restore': '계정 정지 해제',
  'person.delete': '계정 지우기',
  'switch.set': '기능 설정 변경',
};

const COLUMNS: Column<AuditDto>[] = [
  { title: '언제', kind: 'time', text: ({ at }) => timeText(at) },
  { title: '누가', text: ({ operator }) => operator },
  { title: '한 일', text: ({ action }) => ACTIONS[action] },
  { title: '대상', text: ({ label }) => label || '지워진 계정' },
  { title: '이유', text: ({ reason }) => reason },
];

export function Audits() {
  return <Listing title="기록" answer={useGetAudit()} columns={COLUMNS} />;
}
