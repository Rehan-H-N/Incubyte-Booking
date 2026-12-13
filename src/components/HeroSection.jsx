import { ArrowRight } from 'lucide-react';
import { formatCurrency } from '../utils/format.js';

export function HeroSection({ upcomingCount, totalSeats, lowestPrice, onExploreClick }) {
  return (
    <section className="hero-section">
      <div className="container">
        <div className="hero-grid">
          <div className="hero-copy">
            <div>
              <p className="hero-eyebrow">Incubyte Booking Show (IBS)</p>
              <h1 className="hero-title">
                Reserve seats for live concerts, summits, and stage premieres across India.
              </h1>
              <p className="hero-subtitle">
                Browse verified schedules across Mumbai, Bengaluru, New Delhi, and Lucknow, check
                live seat inventory, and manage your reservations in one place.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={onExploreClick}
                className="btn btn-primary btn-lg"
              >
                <span>Browse Upcoming Events</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="hero-media">
            <img
              src="/src/assets/images/venue_ncpa_mumbai_1797165505550.jpg"
              alt="NCPA Jamshed Bhabha Theatre auditorium in Mumbai before an evening concert"
              referrerPolicy="no-referrer"
            />
            <div className="hero-scrim" />
            <div className="hero-caption">
              <p className="hero-caption-kicker">
                Featured Venue · NCPA Jamshed Bhabha Theatre, Mumbai
              </p>
              <p className="hero-caption-title">
                Direct box-office allocation with instant seat confirmation
              </p>
            </div>
          </div>
        </div>

        <div className="hero-metrics">
          <div>
            <p className="metric-label">Upcoming Events</p>
            <p className="metric-value tabular-nums">{upcomingCount}</p>
          </div>
          <div>
            <p className="metric-label">Available Seats</p>
            <p className="metric-value tabular-nums">{totalSeats.toLocaleString('en-IN')}</p>
          </div>
          <div>
            <p className="metric-label">Tickets Starting From</p>
            <p className="metric-value tabular-nums">
              {lowestPrice !== null ? formatCurrency(lowestPrice) : '—'}
            </p>
          </div>
          <div>
            <p className="metric-label">Booking Policy</p>
            <p className="metric-policy">Free cancellation before curtain</p>
          </div>
        </div>
      </div>
    </section>
  );
}
