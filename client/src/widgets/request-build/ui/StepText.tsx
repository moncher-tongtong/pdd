import { BookOpen, CircleAlert, FileText, Pencil, Terminal } from 'lucide-react';
import type { BuildStep } from '@/entities/request-build';
import { UI } from '@/shared/config/ui';

const ICONS = { skill: BookOpen, read: FileText, edit: Pencil, run: Terminal, failed: CircleAlert };

/** 말은 그대로, 도구를 쓴 것은 무엇을 했는지 아이콘으로 앞에 붙여요. */
export function StepText({ step: { kind, text } }: { step: Pick<BuildStep, 'kind' | 'text'> }) {
  if (kind === 'say' || kind === 'stage') return text;
  const Icon = ICONS[kind];
  return (
    <>
      <Icon size={14} aria-label={UI.build.kinds[kind]} />
      <code>{text}</code>
    </>
  );
}
