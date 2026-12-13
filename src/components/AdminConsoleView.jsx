import { useState } from 'react';
import { Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { apiClient, ApiError } from '../api/client.js';
import {
  formatCurrency,
  formatEventDate,
  formatEventTime,
  isEventPast,
  toLocalDateTimeInputValue,
} from '../utils/format.js';

const EMPTY_FORM = {
  event_code: '',
  name: '',
  venue: '',
  category: 'concert',
  date_time: '',
  ticket_price: '',
  seats_available: '',
  description: '',
};

export function AdminConsoleView({ token, events, loading, onRefresh }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [addSeatsTarget, setAddSeatsTarget] = useState(null);
  const [seatsAmount, setSeatsAmount] = useState('50');
  const [seatsError, setSeatsError] = useState(null);
  const [addingSeats, setAddingSeats] = useState(false);

  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [tableError, setTableError] = useState(null);

  const openCreateModal = () => {
    setEditingEvent(null);
    const defaultFuture = new Date(Date.now() + 14 * 86400_000);
    defaultFuture.setMinutes(0, 0, 0);
    setForm({
      ...EMPTY_FORM,
      date_time: toLocalDateTimeInputValue(defaultFuture.toISOString()),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (ev) => {
    setEditingEvent(ev);
    setForm({
      event_code: ev.event_code,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      date_time: toLocalDateTimeInputValue(ev.date_time),
      ticket_price: String(ev.ticket_price),
      seats_available: String(ev.seats_available),
      description: ev.description ?? '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const isoDate = new Date(form.date_time).toISOString();
      const payload = {
        event_code: form.event_code.trim(),
        name: form.name.trim(),
        venue: form.venue.trim(),
        category: form.category,
        date_time: isoDate,
        ticket_price: Number(form.ticket_price),
        seats_available: Number(form.seats_available),
        description: form.description.trim(),
      };

      if (editingEvent) {
        await apiClient.updateEvent(token, editingEvent.id, payload);
      } else {
        await apiClient.createEvent(token, payload);
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddSeatsSubmit = async (e) => {
    e.preventDefault();
    if (!addSeatsTarget) return;
    setSeatsError(null);
    setAddingSeats(true);
    try {
      const seatsNum = Number(seatsAmount);
      await apiClient.addSeats(token, addSeatsTarget.id, seatsNum);
      setAddSeatsTarget(null);
      await onRefresh();
    } catch (err) {
      setSeatsError(err instanceof ApiError ? err.message : 'Unable to add seats.');
    } finally {
      setAddingSeats(false);
    }
  };

  const handleDelete = async (eventId) => {
    setTableError(null);
    setDeletingId(eventId);
    try {
      await apiClient.deleteEvent(token, eventId);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setTableError(err instanceof ApiError ? err.message : 'Unable to delete event.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="container page-section">
      <div className="section-header section-header-bordered">
        <div>
          <h1 className="section-title">Manage Events</h1>
          <p className="section-subtitle">
            Add new events, adjust ticket pricing or schedules, expand seat inventory, or remove
            listings.
          </p>
        </div>

        <button type="button" onClick={openCreateModal} className="btn btn-primary">
          <Plus size={16} aria-hidden="true" />
          <span>Add Event</span>
        </button>
      </div>

      {tableError && (
        <div role="alert" className="alert-error" style={{ marginBottom: '20px' }}>
          {tableError}
        </div>
      )}

      <div className="table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Event & Venue</th>
              <th>Category</th>
              <th>Date & Time</th>
              <th className="text-right">Price</th>
              <th className="text-right">Seats</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  Loading events...
                </td>
              </tr>
            ) : events.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No events found. Create your first event above.
                </td>
              </tr>
            ) : (
              events.map((ev) => {
                const past = isEventPast(ev.date_time);
                return (
                  <tr key={ev.id}>
                    <td className="font-mono nowrap" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {ev.event_code}
                    </td>
                    <td>
                      <p style={{ fontWeight: 500 }}>{ev.name}</p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{ev.venue}</p>
                    </td>
                    <td className="nowrap" style={{ textTransform: 'capitalize', color: 'var(--text-secondary)' }}>
                      {ev.category}
                    </td>
                    <td className="nowrap" style={{ color: 'var(--text-secondary)' }}>
                      <span>{formatEventDate(ev.date_time)}</span>
                      <span style={{ margin: '0 4px', color: '#a1a1aa' }}>·</span>
                      <span>{formatEventTime(ev.date_time)}</span>
                      {past && (
                        <span style={{ marginLeft: '8px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          (Past)
                        </span>
                      )}
                    </td>
                    <td className="text-right font-mono tabular-nums">{formatCurrency(ev.ticket_price)}</td>
                    <td className="text-right font-mono tabular-nums">{ev.seats_available}</td>
                    <td className="text-right nowrap">
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setAddSeatsTarget(ev);
                            setSeatsAmount('50');
                            setSeatsError(null);
                          }}
                          aria-label={`Add seats to ${ev.name}`}
                          className="btn btn-secondary btn-sm"
                        >
                          <Users size={14} aria-hidden="true" />
                          <span>+ Seats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(ev)}
                          aria-label={`Edit ${ev.name}`}
                          className="btn btn-secondary btn-sm"
                        >
                          <Pencil size={14} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteId === ev.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="btn btn-secondary btn-sm"
                            >
                              Keep
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === ev.id}
                              onClick={() => handleDelete(ev.id)}
                              className="btn btn-danger btn-sm"
                            >
                              {deletingId === ev.id ? '...' : 'Confirm'}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(ev.id)}
                            aria-label={`Delete ${ev.name}`}
                            className="btn btn-danger-soft btn-sm"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {formOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-event-modal-title"
        >
          <div className="modal-card wide">
            <div className="modal-header">
              <h2 id="admin-event-modal-title" className="modal-title">
                {editingEvent ? `Edit ${editingEvent.event_code}` : 'Create New Event'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close event form"
                className="icon-btn"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="modal-body">
              <div className="form-grid-2">
                <div>
                  <label htmlFor="ev-code" className="field-label">
                    Event code
                  </label>
                  <input
                    id="ev-code"
                    type="text"
                    required
                    value={form.event_code}
                    onChange={(e) => setForm({ ...form, event_code: e.target.value })}
                    placeholder="CON-2027-09"
                    className="field-input font-mono"
                    style={{ textTransform: 'uppercase' }}
                  />
                </div>

                <div>
                  <label htmlFor="ev-category" className="field-label">
                    Category
                  </label>
                  <select
                    id="ev-category"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="field-select"
                  >
                    <option value="concert">Concert</option>
                    <option value="conference">Conference</option>
                    <option value="sports">Sports</option>
                    <option value="theatre">Theatre</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="ev-name" className="field-label">
                  Event name
                </label>
                <input
                  id="ev-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Monsoon Classical Evening"
                  className="field-input"
                />
              </div>

              <div className="form-grid-2">
                <div>
                  <label htmlFor="ev-venue" className="field-label">
                    Venue
                  </label>
                  <input
                    id="ev-venue"
                    type="text"
                    required
                    value={form.venue}
                    onChange={(e) => setForm({ ...form, venue: e.target.value })}
                    placeholder="NCPA Theatre, Mumbai"
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor="ev-datetime" className="field-label">
                    Date & time
                  </label>
                  <input
                    id="ev-datetime"
                    type="datetime-local"
                    required
                    value={form.date_time}
                    onChange={(e) => setForm({ ...form, date_time: e.target.value })}
                    className="field-input"
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div>
                  <label htmlFor="ev-price" className="field-label">
                    Ticket price (₹)
                  </label>
                  <input
                    id="ev-price"
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={form.ticket_price}
                    onChange={(e) => setForm({ ...form, ticket_price: e.target.value })}
                    placeholder="1499"
                    className="field-input font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="ev-seats" className="field-label">
                    Seats available
                  </label>
                  <input
                    id="ev-seats"
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={form.seats_available}
                    onChange={(e) => setForm({ ...form, seats_available: e.target.value })}
                    placeholder="120"
                    className="field-input font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ev-description" className="field-label">
                  Description
                </label>
                <textarea
                  id="ev-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Brief venue and program notes..."
                  className="field-textarea"
                />
              </div>

              {formError && (
                <div role="alert" className="alert-error">
                  {formError}
                </div>
              )}

              <div className="modal-actions">
                <button type="button" onClick={() => setFormOpen(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn btn-primary">
                  {submitting ? 'Saving...' : editingEvent ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {addSeatsTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-seats-modal-title"
        >
          <div className="modal-card narrow">
            <div className="modal-header">
              <h2 id="add-seats-modal-title" className="modal-title">
                Add Seats
              </h2>
              <button
                type="button"
                onClick={() => setAddSeatsTarget(null)}
                aria-label="Close add seats dialog"
                className="icon-btn"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleAddSeatsSubmit} className="modal-body">
              <div>
                <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>{addSeatsTarget.name}</p>
                <p className="tabular-nums" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Current inventory: {addSeatsTarget.seats_available} seats
                </p>
              </div>

              <div>
                <label htmlFor="seats-to-add" className="field-label">
                  Additional seats to release
                </label>
                <input
                  id="seats-to-add"
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={seatsAmount}
                  onChange={(e) => setSeatsAmount(e.target.value)}
                  className="field-input font-mono tabular-nums"
                />
              </div>

              {seatsError && (
                <div role="alert" className="alert-error">
                  {seatsError}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => setAddSeatsTarget(null)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={addingSeats} className="btn btn-primary">
                  {addingSeats ? 'Adding...' : 'Add Seats'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
