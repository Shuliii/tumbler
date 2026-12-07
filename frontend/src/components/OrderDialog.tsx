/**
 * "Order this design", two steps:
 *   1. Check your order: a picture of the design, the tumbler, name + WhatsApp.
 *   2. Order placed: the order code and a big "chat the shop on WhatsApp" button
 *      (the message is pre-typed with the code). Payment is arranged there.
 * WhatsApp is never opened automatically: phones often block that, and a button
 * the customer taps themselves feels more trustworthy.
 */
import { useState } from 'react';
import type { CreateOrderResponse } from '../../../shared/orders.ts';

interface Props {
  /** Small picture of the flat design (data URL). */
  preview: string;
  productName: string;
  designTitle: string;
  onSubmit(name: string, whatsapp: string): Promise<CreateOrderResponse>;
  onClose(): void;
}

export function OrderDialog({ preview, productName, designTitle, onSubmit, onClose }: Props) {
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<CreateOrderResponse | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setDone(await onSubmit(name.trim(), whatsapp));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // Don't let the dialog close mid-upload, or the customer never sees their order code.
  const close = () => !busy && onClose();

  const summary = (
    <div className="order-summary">
      <img src={preview} alt="Your design" />
      <div>
        <strong>{designTitle}</strong>
        <span className="muted">{productName} tumbler</span>
      </div>
    </div>
  );

  return (
    <div className="dialog-backdrop" onClick={close}>
      <div className="dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {done ? (
          <>
            <h2>Order placed!</h2>
            <p className="order-code-line">
              Your order code <strong className="order-code">{done.code}</strong>
            </p>
            {summary}
            {done.whatsappUrl ? (
              <>
                <p className="muted">
                  Last step: send the shop a WhatsApp message (it's already typed for you). They'll confirm the price and
                  how to pay.
                </p>
                <div className="dialog-actions stacked">
                  <a className="primary-btn whatsapp-btn" href={done.whatsappUrl} target="_blank" rel="noreferrer">
                    <WhatsAppIcon />
                    Chat the shop on WhatsApp
                  </a>
                  <button className="link-btn" onClick={onClose}>
                    Close
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="muted">The shop will contact you on WhatsApp about the price and payment.</p>
                <div className="dialog-actions">
                  <button className="primary-btn" onClick={onClose}>
                    Done
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <form onSubmit={submit}>
            <h2>Check your order</h2>
            {summary}
            <label className="field">
              Your name
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoComplete="name" />
            </label>
            <label className="field">
              WhatsApp number
              <input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                inputMode="tel"
                autoComplete="tel"
                placeholder="0812 3456 7890"
                required
              />
            </label>
            <p className="muted small">No payment now: the shop confirms the price on WhatsApp (transfer, QRIS or cash).</p>
            {error && <p className="form-error">{error}</p>}
            <div className="dialog-actions">
              <button type="submit" className="primary-btn" disabled={busy}>
                {busy ? 'Placing order…' : 'Place order'}
              </button>
              <button type="button" className="secondary-btn" disabled={busy} onClick={close}>
                Back
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.3Z" />
    </svg>
  );
}
