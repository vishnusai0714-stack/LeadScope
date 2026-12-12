import type { ReactNode, HTMLAttributes } from 'react';
import { cn } from '../../lib/utils.js';

export interface TableProps extends HTMLAttributes<HTMLTableElement> {
  className?: string;
}

export function Table({ className, ...props }: TableProps) {
  return (
    <div className="relative w-full overflow-auto">
      <table className={cn('w-full border-collapse', className)} {...props} />
    </div>
  );
}

export interface TableHeaderProps extends HTMLAttributes<HTMLTableSectionElement> {}

export function TableHeader({ className, ...props }: TableHeaderProps) {
  return (
    <thead className={cn('border-b border-border-strong bg-transparent', className)} {...props} />
  );
}

export interface TableBodyProps extends HTMLAttributes<HTMLTableSectionElement> {}

export function TableBody({ className, ...props }: TableBodyProps) {
  return (
    <tbody className={cn('divide-y divide-border/50', className)} {...props} />
  );
}

export interface TableFooterProps extends HTMLAttributes<HTMLTableSectionElement> {}

export function TableFooter({ className, ...props }: TableFooterProps) {
  return (
    <tfoot className={cn('border-t border-border-strong bg-surface/50', className)} {...props} />
  );
}

export interface TableHeadProps extends HTMLAttributes<HTMLTableCellElement> {
  as?: 'th' | 'td';
}

export function TableHead({ className, as: Component = 'th', children, ...props }: TableHeadProps & { children?: ReactNode }) {
  return (
    <Component className={cn('h-10 px-4 text-left align-middle font-semibold text-muted uppercase text-[11px] tracking-[1.1px]', className)} {...props}>
      {children}
    </Component>
  );
}

export interface TableRowProps extends HTMLAttributes<HTMLTableRowElement> {}

export function TableRow({ className, ...props }: TableRowProps) {
  return (
    <tr className={cn('transition-colors', className)} {...props} />
  );
}

export interface TableCellProps extends HTMLAttributes<HTMLTableCellElement> {}

export function TableCell({ className, children, ...props }: TableCellProps & { children?: ReactNode }) {
  return (
    <td className={cn('p-4 align-middle', className)} {...props}>
      {children}
    </td>
  );
}

export interface TableCaptionProps extends HTMLAttributes<HTMLTableCaptionElement> {}

export function TableCaption({ className, ...props }: TableCaptionProps) {
  return (
    <caption className={cn('mt-2 text-sm text-muted', className)} {...props} />
  );
}
