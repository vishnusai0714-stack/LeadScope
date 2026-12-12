import type { ReactNode } from 'react';
import { BarChart3 } from 'lucide-react';
import { Card } from '../ui/card.js';

export interface ChartTable {
  headers: string[];
  rows: Array<Array<string | number>>;
  caption: string;
}

export function ChartCard({
  title,
  description,
  children,
  empty = false,
  emptyText = 'No records match these filters.',
  table,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  empty?: boolean;
  emptyText?: string;
  table: ChartTable;
}) {
  return (
    <Card padding="sm" className="min-w-0">
      <div>
        <h3 className="font-display text-[14px] leading-tight text-ink">{title}</h3>
        {description ? <p className="mt-1 text-[12px] leading-5 text-muted">{description}</p> : null}
      </div>
      {empty ? (
        <div className="mt-4 flex h-[220px] flex-col items-center justify-center rounded-lg border border-dashed border-border-strong px-4 text-center">
          <BarChart3 className="h-5 w-5 text-muted/60" aria-hidden="true" />
          <p className="mt-2 text-[12px] text-muted">{emptyText}</p>
        </div>
      ) : (
        <div
          className="mt-4 h-[220px] w-full min-w-0 sm:h-[250px]"
          role="img"
          aria-label={`${title}. ${description ?? ''} A data table follows.`}
        >
          {children}
        </div>
      )}
      <details className="mt-3">
        <summary className="cursor-pointer text-[11px] text-muted hover:text-ink">
          View data table
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <caption className="sr-only">{table.caption}</caption>
            <thead>
              <tr className="border-b border-border-strong text-muted">
                {table.headers.map((header) => (
                  <th key={header} scope="col" className="py-1.5 pr-3 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.length === 0 ? (
                <tr>
                  <td colSpan={table.headers.length} className="py-2 text-muted">
                    No rows.
                  </td>
                </tr>
              ) : (
                table.rows.map((row, index) => (
                  <tr key={`${row[0]}-${index}`} className="border-b border-border/40">
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex} className="py-1.5 pr-3 text-ink/85">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}
