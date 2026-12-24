import { useGetAudit } from './api/admin';
import type { AuditAction, AuditDto } from './api/admin';
import { Listing } from './Listing';
import type { Column } from './Listing';
import { timeText } from './time';

const ACTIONS: Record<AuditAction, string> = {
  'organization.suspend': '조직 멈추기',
  'organization.restore': '조직 되살리기',
  'organization.delete': '조직 지우기',
  'person.suspend': '사람 멈추기',
  'person.restore': '사람 되살리기',
  'person.delete': '사람 지우기',
  'switch.set': '기능 끄고 켜기',
};

const COLUMNS: Column<AuditDto>[] = [
  { title: '언제', kind: 'time', text: ({ at }) => timeText(at) },
  { title: '누가', text: ({ operator }) => operator },
  { title: '한 일', text: ({ action }) => ACTIONS[action] },
  { title: '대상', text: ({ label }) => label || '지운 사람' },
  { title: '까닭', text: ({ reason }) => reason },
];

export function Audits() {
  return <Listing title="기록" answer={useGetAudit()} columns={COLUMNS} />;
}
