import type { Metadata } from 'next';
import { AdminWorkspace } from '../../features/admin/admin-workspace';
import '../../features/admin/admin.css';

export const metadata: Metadata = { title: 'Admin | Threadform Studio' };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminWorkspace>{children}</AdminWorkspace>;
}
