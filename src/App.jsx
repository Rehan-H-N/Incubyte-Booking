import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiClient, ApiError } from './api/client.js';
import { AdminConsoleView } from './components/AdminConsoleView.jsx';
import { AuthModal } from './components/AuthModal.jsx';
import { BookingModal } from './components/BookingModal.jsx';
import { EventCard } from './components/EventCard.jsx';
import { HeroSection } from './components/HeroSection.jsx';
import { MyBookingsView } from './components/MyBookingsView.jsx';
import { Navbar } from './components/Navbar.jsx';
import { SearchFilterBar } from './components/SearchFilterBar.jsx';

const INITIAL_FILTERS = {
  q: '',
  venue: '',
  category: 'all',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export default function App() {
  const [activePage, setActivePage] = useState('events');
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [hasAdmin, setHasAdmin] = useState(true);

  const [allUpcoming, setAllUpcoming] = useState([]);
  const [displayedEvents, setDisplayedEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState(null);

  const [filters, setFilters] = useState(INITIAL_FILTERS);

  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState(null);

  const [adminEvents, setAdminEvents] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [bookingTarget, setBookingTarget] = useState(null);

  const catalogRef = useRef(null);
  const isFirstFilterRun = useRef(true);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        filters.q.trim() ||
          filters.venue.trim() ||
          filters.category !== 'all' ||
          filters.startDate ||
          filters.endDate ||
          filters.minPrice.trim() !== '' ||
          filters.maxPrice.trim() !== ''
      ),
    [filters]
  );

  const refreshAdminStatus = useCallback(async () => {
    try {
      const res = await apiClient.getAdminStatus();
      setHasAdmin(res.hasAdmin);
    } catch {
      // Ignore transient status fetch failure
    }
  }, []);

  const loadUpcomingEvents = useCallback(async () => {
    setEventsLoading(true);
    setEventsError(null);
    try {
      const res = await apiClient.getUpcomingEvents();
      setAllUpcoming(res.events);
      setDisplayedEvents(res.events);
    } catch (err) {
      setEventsError(err instanceof ApiError ? err.message : 'Unable to load events.');
    } finally {
      setEventsLoading(false);
    }
  }, []);

  const loadFilteredEvents = useCallback(async (nextFilters) => {
    const anyFilter =
      nextFilters.q.trim() ||
      nextFilters.venue.trim() ||
      nextFilters.category !== 'all' ||
      nextFilters.startDate ||
      nextFilters.endDate ||
      nextFilters.minPrice.trim() !== '' ||
      nextFilters.maxPrice.trim() !== '';

    setEventsLoading(true);
    setEventsError(null);
    try {
      if (!anyFilter) {
        const res = await apiClient.getUpcomingEvents();
        setAllUpcoming(res.events);
        setDisplayedEvents(res.events);
      } else {
        const res = await apiClient.searchEvents(nextFilters);
        setDisplayedEvents(res.events);
      }
    } catch (err) {
      setEventsError(err instanceof ApiError ? err.message : 'Unable to search events.');
    } finally {
      setEventsLoading(false);
    }
  }, []);

  const loadMyBookings = useCallback(async (authToken) => {
    setBookingsLoading(true);
    setBookingsError(null);
    try {
      const res = await apiClient.getMyBookings(authToken);
      setBookings(res.bookings);
    } catch (err) {
      setBookingsError(err instanceof ApiError ? err.message : 'Unable to load bookings.');
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  const loadAdminEvents = useCallback(async (authToken) => {
    setAdminLoading(true);
    try {
      const res = await apiClient.getAllEventsAdmin(authToken);
      setAdminEvents(res.events);
    } catch {
      // Handled inside admin view
    } finally {
      setAdminLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAdminStatus();
    loadUpcomingEvents();
  }, [refreshAdminStatus, loadUpcomingEvents]);

  useEffect(() => {
    if (isFirstFilterRun.current) {
      isFirstFilterRun.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      loadFilteredEvents(filters);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [filters, loadFilteredEvents]);

  const handleAuthenticated = (newToken, loggedUser) => {
    setToken(newToken);
    setUser(loggedUser);
    refreshAdminStatus();
    loadMyBookings(newToken);
    if (loggedUser.role === 'admin') {
      loadAdminEvents(newToken);
    }
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
    setBookings([]);
    setAdminEvents([]);
    if (activePage === 'admin') {
      setActivePage('events');
    }
  };

  const handleNavigate = (page) => {
    setActivePage(page);
    if (page === 'bookings' && token) {
      loadMyBookings(token);
    } else if (page === 'admin' && token && user?.role === 'admin') {
      loadAdminEvents(token);
    } else if (page === 'events') {
      loadFilteredEvents(filters);
    }
  };

  const handleBooked = (newBooking, updatedEvent) => {
    setBookings((prev) => [newBooking, ...prev]);
    setAllUpcoming((prev) => prev.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev)));
    setDisplayedEvents((prev) => prev.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev)));
    setAdminEvents((prev) => prev.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev)));
  };

  const handleCancelBooking = async (bookingId) => {
    if (!token) return;
    const res = await apiClient.cancelBooking(token, bookingId);
    setBookings((prev) => prev.map((b) => (b.id === res.booking.id ? res.booking : b)));
    setAllUpcoming((prev) => prev.map((ev) => (ev.id === res.event.id ? res.event : ev)));
    setDisplayedEvents((prev) => prev.map((ev) => (ev.id === res.event.id ? res.event : ev)));
    setAdminEvents((prev) => prev.map((ev) => (ev.id === res.event.id ? res.event : ev)));
  };

  const handleAdminRefresh = async () => {
    if (token && user?.role === 'admin') {
      await Promise.all([loadAdminEvents(token), loadFilteredEvents(filters)]);
    }
  };

  const totalSeats = useMemo(
    () => allUpcoming.reduce((sum, ev) => sum + ev.seats_available, 0),
    [allUpcoming]
  );

  const lowestPrice = useMemo(() => {
    if (allUpcoming.length === 0) return null;
    return Math.min(...allUpcoming.map((ev) => ev.ticket_price));
  }, [allUpcoming]);

  return (
    <div className="app-shell">
      <Navbar
        activePage={activePage}
        user={user}
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="app-main">
        {activePage === 'events' && (
          <>
            <HeroSection
              upcomingCount={allUpcoming.length}
              totalSeats={totalSeats}
              lowestPrice={lowestPrice}
              onExploreClick={() => {
                catalogRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            <section
              ref={catalogRef}
              aria-labelledby="upcoming-events-heading"
              className="container page-section"
            >
              <div className="section-header">
                <div>
                  <h2 id="upcoming-events-heading" className="section-title">
                    Upcoming Events
                  </h2>
                  <p className="section-subtitle">
                    {hasActiveFilters
                      ? `Showing ${displayedEvents.length} matching upcoming event${displayedEvents.length === 1 ? '' : 's'}`
                      : 'All scheduled upcoming performances, summits, and fixtures'}
                  </p>
                </div>
              </div>

              <SearchFilterBar
                filters={filters}
                onChange={setFilters}
                onReset={() => setFilters(INITIAL_FILTERS)}
                hasActiveFilters={hasActiveFilters}
              />

              {eventsError && (
                <div role="alert" className="alert-error" style={{ marginBottom: '20px' }}>
                  {eventsError}
                </div>
              )}

              {eventsLoading ? (
                <div className="events-grid">
                  {[1, 2, 3].map((idx) => (
                    <div key={idx} className="skeleton-card" />
                  ))}
                </div>
              ) : displayedEvents.length === 0 ? (
                <div className="empty-state">
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 600 }}>
                    No matching upcoming events
                  </h3>
                  <p>
                    Try adjusting your search keywords, date range, or price filter to see more
                    scheduled events.
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={() => setFilters(INITIAL_FILTERS)}
                      className="btn btn-primary"
                      style={{ marginTop: '16px' }}
                    >
                      Clear All Filters
                    </button>
                  )}
                </div>
              ) : (
                <div data-testid="events-grid" className="events-grid">
                  {displayedEvents.map((ev) => (
                    <EventCard key={ev.id} event={ev} onBook={(target) => setBookingTarget(target)} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activePage === 'bookings' && (
          <MyBookingsView
            bookings={bookings}
            loading={bookingsLoading}
            error={bookingsError}
            isAuthenticated={Boolean(user && token)}
            onOpenAuth={() => setAuthModalOpen(true)}
            onBrowseEvents={() => setActivePage('events')}
            onCancelBooking={handleCancelBooking}
          />
        )}

        {activePage === 'admin' && user?.role === 'admin' && token && (
          <AdminConsoleView
            token={token}
            events={adminEvents}
            loading={adminLoading}
            onRefresh={handleAdminRefresh}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>
            Incubyte Booking Show (IBS)
          </p>
          <p>Direct event ticketing · Real-time seat inventory</p>
        </div>
      </footer>

      <BookingModal
        event={bookingTarget}
        user={user}
        token={token}
        onClose={() => setBookingTarget(null)}
        onRequireAuth={() => setAuthModalOpen(true)}
        onBooked={handleBooked}
        onViewMyBookings={() => handleNavigate('bookings')}
      />

      <AuthModal
        open={authModalOpen}
        hasAdmin={hasAdmin}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
