import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { UI } from '@/shared/config/ui';
import { IconButton } from '@/shared/ui/IconButton';
import { Section } from '@/shared/ui/panel';

/** 줄을 더하고 빼는 목록이에요. 새로 더한 줄은 `children`이 빈 칸으로 그려요. */
export function Rows<Row>({
  title,
  first,
  children,
}: {
  title: string;
  first: Row[];
  children: (row?: Row) => ReactNode;
}) {
  const [rows, setRows] = useState<{ key: number; row?: Row }[]>(first.map((row, key) => ({ key, row })));
  const add = (): void => setRows([...rows, { key: (rows.at(-1)?.key ?? -1) + 1 }]);
  return (
    <Section title={title}>
      <ul className="prd-rows">
        {rows.map(({ key, row }) => (
          <li key={key}>
            <div>{children(row)}</div>
            <IconButton
              icon={X}
              label={UI.prd.remove(title)}
              onClick={() => setRows(rows.filter((item) => item.key !== key))}
            />
          </li>
        ))}
      </ul>
      <button type="button" className="fm-button" onClick={add}>
        <Plus size={14} />
        {UI.prd.add(title)}
      </button>
    </Section>
  );
}
