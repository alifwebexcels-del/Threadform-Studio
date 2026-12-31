import Link from 'next/link';
import { BrandMark, Icon } from '../../features/studio/icons';
import { OrderLookup } from '../../features/orders/order-lookup';

export default function OrdersPage() {
  return <div className="studio-shell">
    <header className="topbar">
      <Link href="/" className="brand"><BrandMark/><span>Threadform <b>Studio</b></span></Link>
      <div className="top-divider"/>
      <nav className="top-nav" aria-label="Workspace navigation">
        <Link href="/my-designs">My designs</Link><Link href="/gallery">Apparel gallery</Link><Link href="/profile">Profile</Link><Link className="nav-current" href="/orders">Orders</Link>
      </nav>
    </header>
    <main className="workspace orders-workspace">
      <div className="workspace-heading"><div>
        <div className="eyebrow"><span className="eyebrow-line"/> Workspace</div>
        <h1>Order lookup</h1><p>View an order and follow up on its production status.</p>
      </div></div>
      <OrderLookup/>
      <Link href="/gallery" className="button secondary back-studio"><Icon name="undo" size={16}/> Back to gallery</Link>
    </main>
  </div>;
}
