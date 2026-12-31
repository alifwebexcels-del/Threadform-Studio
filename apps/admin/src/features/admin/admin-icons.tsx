import {
  ArrowDownToLine,
  ArrowRight,
  ChevronRight,
  CircleCheck,
  Clock,
  ExternalLink,
  Factory,
  FileText,
  LayoutGrid,
  Menu,
  Plus,
  Search,
  Shirt,
  SlidersHorizontal,
  Tag,
  Users,
  Wallet,
  X,
  ClipboardList,
  type LucideIcon,
} from 'lucide-react';

const icons = {
  overview: LayoutGrid,
  orders: ClipboardList,
  production: Factory,
  catalog: Shirt,
  pricing: Tag,
  exports: ArrowDownToLine,
  customers: Users,
  settings: SlidersHorizontal,
  arrow: ArrowRight,
  chevron: ChevronRight,
  external: ExternalLink,
  search: Search,
  plus: Plus,
  close: X,
  wallet: Wallet,
  clock: Clock,
  check: CircleCheck,
  menu: Menu,
  file: FileText,
} satisfies Record<string, LucideIcon>;

export type AdminIconName = keyof typeof icons;

export function BrandMark() {
  return (
    <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
      <rect width="36" height="36" rx="11" fill="#173e38" />
      <path d="M7 11.5 18 6l11 5.5-11 5.6Z" fill="#c7f1da" />
      <path d="m7 17 11 5.6L29 17v4.2L18 27 7 21.2Z" fill="#83c8a5" />
    </svg>
  );
}

export function AdminIcon({ name, size = 19 }: { name: AdminIconName; size?: number }) {
  const Icon = icons[name];
  return <Icon size={size} strokeWidth={1.7} aria-hidden="true" />;
}
