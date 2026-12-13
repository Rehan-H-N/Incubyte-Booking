import { useState } from 'react';
import { CheckCircle2, Ticket, XCircle } from 'lucide-react';
import {
  formatBookingTimestamp,
  formatCurrency,
  formatEventDate,
  formatEventTime,
  isEventPast,
} from '../utils/format.js';

export function MyBookingsView({
  bookings,
  loading,
  error,
  isAuthenticated,
  onOpenAuth,
  onBrowseEvents,
  onCancelBooking,
}) {
  const [confirmingId, setConfirmingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [actionError, setActionError] = useState(null);

  if (!isAuthenticated) {
    return (
      <section className="container page-section" style={{ maxWidth: '896px' }}>
        <div className="empty-state">
          <Ticket size={32} style={{ color: '#a1a1aa', marginBottom: '12px' }} aria-hidden="true" />
          <h1 className="section-title" style={{ fontSize: '1.5rem' }}>
            Sign in to view your bookings
          </h1>
          <p>
            Access your confirmed ticket reservations, review receipts, or cancel upcoming bookings.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="btn btn-primary"
            style={{ marginTop: '20px' }}
          >
            Sign In
          </button>
        </div>
      </section>
    );
  }

  const handleConfirmCancel = async (bookingId) => {
    setActionError(null);
    setCancellingId(bookingId);
    try {
      await onCancelBooking(bookingId);
      setConfirmingId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <section className="container page-section" style={{ maxWidth: '1024px' }}>
      <div className="section-header section-header-bordered">
        <div>
          <h1 className="section-title">My Bookings</h1>
          <p className="section-subtitle">
            Review confirmed reservations or cancel tickets before an event begins.
          </p>
        </div>
        <button type="button" onClick={onBrowseEvents} className="btn btn-outline">
          Browse Events
        </button>
      </div>

      {(error || actionError) && (
        <div role="alert" className="alert-error" style={{ marginBottom: '20px' }}>
          {actionError || error}
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton-card" style={{ height: '112px' }} />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="empty-state">
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>No bookings yet</h2>
          <p>
            Once you reserve tickets for an upcoming event, your booking receipt and cancellation
            controls will appear here.
          </p>
          <button
            type="button"
            onClick={onBrowseEvents}
            className="btn btn-primary"
            style={{ marginTop: '20px' }}
          >
            Find Upcoming Events
          </button>
        </div>
      ) : (
        <div className="bookings-list">
          {bookings.map((b) => {
            const past = isEventPast(b.date_time);
            const canCancel = b.status === 'confirmed' && !past;
            const isConfirming = confirmingId === b.id;
            const isCancelling = cancellingId === b.id;

            return (
              <div key={b.id} data-testid={`booking-row-${b.id}`} className="booking-row">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div className="booking-meta">
                    <span className="font-mono">Booking #{b.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{b.event_code}</span>
                    <span aria-hidden="true">·</span>
                    {b.status === 'confirmed' ? (
                      <span className="status-confirmed">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>Confirmed</span>
                      </span>
                    ) : (
                      <span className="status-cancelled">
                        <XCircle size={14} aria-hidden="true" />
                        <span>Cancelled</span>
                      </span>
                    )}
                  </div>

                  <h3 style={{ fontSize: '1.125rem', fontWeight: 600 }}>{b.event_name}</h3>

                  <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    {b.venue} · {formatEventDate(b.date_time)} at {formatEventTime(b.date_time)}
                  </p>

                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Booked {formatBookingTimestamp(b.booked_at)}
                    {b.cancelled_at ? ` · Cancelled ${formatBookingTimestamp(b.cancelled_at)}` : ''}
                  </p>
                </div>

                <div className="booking-actions">
                  <div style={{ textAlign: 'right' }}>
                    <p className="font-mono tabular-nums" style={{ fontSize: '1.125rem', fontWeight: 600 }}>
                      {formatCurrency(b.total_price)}
                    </p>
                    <p className="tabular-nums" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {b.tickets} ticket{b.tickets === 1 ? '' : 's'} · {formatCurrency(b.ticket_price)} each
                    </p>
                  </div>

                  {canCancel && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            disabled={isCancelling}
                            onClick={() => setConfirmingId(null)}
                            className="btn btn-secondary btn-sm"
                          >
                            Keep
                          </button>
                          <button
                            type="button"
                            disabled={isCancelling}
                            onClick={() => handleConfirmCancel(b.id)}
                            className="btn btn-danger btn-sm"
                          >
                            {isCancelling ? 'Cancelling...' : 'Confirm Cancel'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingId(b.id)}
                          aria-label={`Cancel booking #${b.id} for ${b.event_name}`}
                          className="btn btn-danger-soft btn-sm"
                        >
                          Cancel Booking
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
