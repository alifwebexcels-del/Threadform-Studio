import Link from 'next/link';
import type { ReactNode } from 'react';
import { sectionHref } from './admin-workspace';
import type { AdminSection } from './admin-data';

export function Heading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="admin-heading">
      <div>
        <div className="admin-kicker">Manufacturing workspace</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && <div className="admin-heading-actions">{action}</div>}
    </div>
  );
}
export function LinkButton({
  to,
  children,
  primary = false,
}: {
  to: AdminSection;
  children: ReactNode;
  primary?: boolean;
}) {
  return (
    <Link className={`admin-btn ${primary ? 'primary' : ''}`} href={sectionHref(to)}>
      {children}
    </Link>
  );
}
