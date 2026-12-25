import { useState } from 'react';
import type { ReactNode } from 'react';
import { isFound, Search } from './Search';

export interface Column<Row> {
  title: string;
  /** 칸에 보이는 글이에요. 찾을 때도 이 글을 봐요. */
  text: (row: Row) => string;
  /** 글을 어떻게 그릴지예요. 적지 않으면 글만 놓아요. */
  cell?: (row: Row) => ReactNode;
  kind?: 'name' | 'count' | 'time';
}

/** 받은 것을 온 순서대로 표에 놓고, 적은 말이 든 줄만 남겨요. 폭이 좁으면 줄마다 칸을 아래로 놓아요. */
export function Listing<Row extends { id: string | number }>({
  title,
  answer: { data: rows, error },
  columns,
  changes,
}: {
  title: string;
  answer: { data?: Row[]; error: Error | null };
  columns: Column<Row>[];
  /** 줄 하나를 바꾸는 버튼이에요. */
  changes?: (row: Row) => ReactNode;
}) {
  const [typed, setTyped] = useState('');
  const found = rows?.filter((row) => columns.some(({ text }) => isFound(text(row), typed)));
  return (
    <>
      <div className="heading">
        <h1>{title}</h1>
        {rows && found && (
          <output>{found.length === rows.length ? rows.length : `${found.length} / ${rows.length}`}</output>
        )}
        <Search label={`${title} 검색`} typed={typed} onType={setTyped} />
      </div>
      {error && <p role="alert">{error.message}</p>}
      {found?.length === 0 && <p>{typed.trim() ? '검색 결과가 없어요.' : '아직 없어요.'}</p>}
      {found && found.length > 0 && (
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.title} scope="col" className={column.kind}>
                  {column.title}
                </th>
              ))}
              {changes && <th scope="col">바꾸기</th>}
            </tr>
          </thead>
          <tbody>
            {found.map((row) => (
              <tr key={row.id}>
                {columns.map(({ title: heading, text, cell = text, kind }) => (
                  <td key={heading} data-title={heading} className={kind}>
                    {cell(row)}
                  </td>
                ))}
                {changes && <td className="changes">{changes(row)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
