import { useState } from 'react';
import { Calendar, Ticket } from 'lucide-react';
import {
  formatCurrency,
  formatEventDate,
  formatEventTime,
  isEventPast,
} from '../utils/format.js';

const CATEGORY_LABEL = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
};

export function EventCard({ event, onBook }) {
  const [imgFailed, setImgFailed] = useState(false);
  const past = isEventPast(event.date_time);
  const soldOut = event.seats_available <= 0;
  const disabled = past || soldOut;

  const buttonLabel = past ? 'Event Started' : soldOut ? 'Sold Out' : 'Book Tickets';
  const seatsClass = soldOut ? 'sold-out' : event.seats_available <= 15 ? 'low' : '';

  return (
    <article data-testid={`event-card-${event.event_code}`} className="event-card">
      <div className="event-media">
        {event.image_url && !imgFailed ? (
          <img
            src={event.image_url}
            alt={`${event.name} at ${event.venue}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="event-media-fallback">
            <span className="font-mono" style={{ fontSize: '0.75rem', color: '#a1a1aa' }}>
              {event.event_code}
            </span>
            <div>
              <p style={{ fontSize: '0.75rem', color: '#d4d4d8' }}>
                {CATEGORY_LABEL[event.category] ?? event.category}
              </p>
              <p className="font-display" style={{ fontSize: '1.125rem', fontWeight: 600, marginTop: '4px' }}>
                {event.venue}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="event-card-body">
        <div>
          <div className="event-kicker">
            <span className="event-kicker-category">
              {CATEGORY_LABEL[event.category] ?? event.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{event.event_code}</span>
            <span aria-hidden="true">·</span>
            <span className="event-venue-truncate">{event.venue}</span>
          </div>

          <h3 className="event-title">{event.name}</h3>

          {event.description && <p className="event-description">{event.description}</p>}
        </div>

        <div className="event-card-footer">
          <div className="event-datetime">
            <Calendar size={14} aria-hidden="true" />
            <span>
              {formatEventDate(event.date_time)} · {formatEventTime(event.date_time)}
            </span>
          </div>

          <div className="event-booking-row">
            <div>
              <p className="event-price tabular-nums">{formatCurrency(event.ticket_price)}</p>
              <p className={`event-seats tabular-nums ${seatsClass}`}>
                {soldOut
                  ? 'Sold out · 0 seats left'
                  : `${event.seats_available} seats available`}
              </p>
            </div>

            <button
              type="button"
              disabled={disabled}
              onClick={() => onBook(event)}
              aria-label={`${buttonLabel} for ${event.name}`}
              className="btn btn-primary"
            >
              <Ticket size={16} aria-hidden="true" />
              <span>{buttonLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
