import { useEffect, useState } from 'react';
import { CheckCircle2, Minus, Plus, X } from 'lucide-react';
import { apiClient, ApiError } from '../api/client.js';
import { formatCurrency, formatEventDate, formatEventTime } from '../utils/format.js';

export function BookingModal({
  event,
  user,
  token,
  onClose,
  onRequireAuth,
  onBooked,
  onViewMyBookings,
}) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    setTickets(1);
    setError(null);
    setConfirmedBooking(null);
    setSubmitting(false);
  }, [event?.id]);

  useEffect(() => {
    if (!event) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [event, onClose]);

  if (!event) return null;

  const maxSelectable = Math.max(1, event.seats_available);
  const total = Math.round(event.ticket_price * tickets * 100) / 100;

  const handleConfirm = async () => {
    if (!token || !user) {
      onRequireAuth();
      return;
    }

    if (!Number.isInteger(tickets) || tickets < 1 || tickets > event.seats_available) {
      setError(`Please select between 1 and ${event.seats_available} tickets.`);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await apiClient.bookTickets(token, event.id, tickets);
      setConfirmedBooking(res.booking);
      onBooked(res.booking, res.event);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to complete booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="booking-modal-title" className="modal-title">
            {confirmedBooking ? 'Reservation Confirmed' : 'Reserve Tickets'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="icon-btn"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {confirmedBooking ? (
          <div className="modal-body">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <CheckCircle2
                size={20}
                style={{ color: 'var(--success-text)', flexShrink: 0, marginTop: '2px' }}
                aria-hidden="true"
              />
              <div>
                <p style={{ fontSize: '0.875rem', fontWeight: 600 }}>
                  Booking #{confirmedBooking.id} confirmed
                </p>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {confirmedBooking.tickets} ticket{confirmedBooking.tickets === 1 ? '' : 's'} reserved
                  for {event.name}.
                </p>
              </div>
            </div>

            <div className="summary-box">
              <div className="summary-line">
                <span style={{ color: 'var(--text-secondary)' }}>Event Code</span>
                <span className="font-mono">{event.event_code}</span>
              </div>
              <div className="summary-line">
                <span style={{ color: 'var(--text-secondary)' }}>Venue</span>
                <span>{event.venue}</span>
              </div>
              <div className="summary-line">
                <span style={{ color: 'var(--text-secondary)' }}>Total Paid</span>
                <span className="font-mono tabular-nums" style={{ fontWeight: 600 }}>
                  {formatCurrency(confirmedBooking.total_price)}
                </span>
              </div>
            </div>

            <div className="modal-actions">
              <button type="button" onClick={onClose} className="btn btn-secondary">
                Done
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewMyBookings();
                }}
                className="btn btn-primary"
              >
                View My Bookings
              </button>
            </div>
          </div>
        ) : (
          <div className="modal-body">
            <div>
              <p className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {event.event_code}
              </p>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginTop: '4px' }}>{event.name}</h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                {event.venue} · {formatEventDate(event.date_time)} at {formatEventTime(event.date_time)}
              </p>
            </div>

            <div className="stepper-row">
              <div>
                <label
                  htmlFor="ticket-quantity"
                  style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500 }}
                >
                  Number of tickets
                </label>
                <p className="tabular-nums" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {event.seats_available} seats remaining · {formatCurrency(event.ticket_price)} each
                </p>
              </div>

              <div className="stepper-controls">
                <button
                  type="button"
                  aria-label="Decrease ticket count"
                  disabled={tickets <= 1}
                  onClick={() => setTickets((t) => Math.max(1, t - 1))}
                  className="stepper-btn"
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <input
                  id="ticket-quantity"
                  type="number"
                  min={1}
                  max={maxSelectable}
                  step={1}
                  value={tickets}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (Number.isNaN(val)) {
                      setTickets(1);
                    } else {
                      setTickets(Math.max(1, Math.min(maxSelectable, val)));
                    }
                  }}
                  className="stepper-input tabular-nums"
                />
                <button
                  type="button"
                  aria-label="Increase ticket count"
                  disabled={tickets >= maxSelectable}
                  onClick={() => setTickets((t) => Math.min(maxSelectable, t + 1))}
                  className="stepper-btn"
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="summary-line">
              <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
                Total Amount
              </span>
              <span className="font-mono tabular-nums" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                {formatCurrency(total)}
              </span>
            </div>

            {error && (
              <div role="alert" className="alert-error">
                {error}
              </div>
            )}

            {!user ? (
              <div
                className="summary-box"
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  Sign in or create an account to confirm your reservation.
                </p>
                <button type="button" onClick={onRequireAuth} className="btn btn-primary btn-sm">
                  Sign In to Book
                </button>
              </div>
            ) : (
              <div className="modal-actions">
                <button type="button" onClick={onClose} className="btn btn-secondary">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirm}
                  className="btn btn-primary"
                >
                  {submitting ? 'Reserving...' : 'Confirm Booking'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
