'use client';

import { useState, type FormEvent } from 'react';
import { Icon } from '../studio/icons';

type Order = { orderId: string; status: string; currency: string; total: string };

export function whatsappLink(orderId: string, phone = '') {
  const number = phone.replace(/\D/g, '');
  const message = `Hello, I would like an update on order ${orderId}.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function OrderLookup() {
  const [id, setId] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [recordedBy, setRecordedBy] = useState('');
  const [paymentMessage, setPaymentMessage] = useState('');

  async function lookup(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(''); setOrder(null); setPaymentMessage('');
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(id.trim())}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(response.status === 404 ? 'Order not found.' : 'Unable to load the order.');
      setOrder(await response.json() as Order);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load the order.'); }
    finally { setBusy(false); }
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (!order) return;
    setBusy(true); setPaymentMessage(''); setError('');
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/payments`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, reference, recordedBy }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? 'Unable to record payment.');
      setPaymentMessage(`Payment recorded. Outstanding balance: ${result.currency} ${result.outstanding}.`);
      setAmount(''); setReference(''); setRecordedBy('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to record payment.'); }
    finally { setBusy(false); }
  }

  return <section className="panel order-lookup">
    <form className="lookup-form" onSubmit={lookup}>
      <label className="field-label">Order ID<input required value={id} onChange={e => setId(e.target.value)} placeholder="ORD-…"/></label>
      <button className="button primary" disabled={busy}>Find order</button>
    </form>
    {error && <p className="order-error" role="alert">{error}</p>}
    {order && <>
      <div className="order-summary">
        <div className="section-label">Order details</div>
        <h2>{order.orderId}</h2>
        <p>{order.status.replaceAll('_', ' ')} · {order.currency} {order.total}</p>
        <a className="button secondary" href={whatsappLink(order.orderId, process.env.NEXT_PUBLIC_WHATSAPP_NUMBER)}
          target="_blank" rel="noreferrer"><Icon name="message" size={16}/> Open WhatsApp</a>
      </div>
      <form className="payment-form" onSubmit={confirm}>
        <h2>Manual payment confirmation</h2>
        <p>Record a deposit or milestone in {order.currency}.</p>
        <label className="field-label">Amount<input required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"/></label>
        <label className="field-label">Payment reference<input required maxLength={120} value={reference} onChange={e => setReference(e.target.value)}/></label>
        <label className="field-label">Recorded by<input required maxLength={120} value={recordedBy} onChange={e => setRecordedBy(e.target.value)}/></label>
        <button className="button primary" disabled={busy}>Confirm payment</button>
        {paymentMessage && <p role="status">{paymentMessage}</p>}
      </form>
    </>}
  </section>;
}
