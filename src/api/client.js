export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, options = {}) {
  const headers = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof payload?.error === 'string' && payload.error.trim()
        ? payload.error
        : `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status);
  }
  return payload;
}

export const apiClient = {
  getAdminStatus: () => request('/api/auth/admin-status'),

  setupAdmin: (data) =>
    request('/api/auth/admin-setup', {
      method: 'POST',
      body: data,
    }),

  register: (data) =>
    request('/api/auth/register', {
      method: 'POST',
      body: data,
    }),

  login: (data) =>
    request('/api/auth/login', {
      method: 'POST',
      body: data,
    }),

  getUpcomingEvents: () => request('/api/events'),

  searchEvents: (filters) => {
    const params = new URLSearchParams();
    if (filters.q.trim()) params.set('q', filters.q.trim());
    if (filters.venue.trim()) params.set('venue', filters.venue.trim());
    if (filters.category && filters.category !== 'all') params.set('category', filters.category);
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.minPrice.trim() !== '') params.set('minPrice', filters.minPrice.trim());
    if (filters.maxPrice.trim() !== '') params.set('maxPrice', filters.maxPrice.trim());
    const qs = params.toString();
    return request(`/api/events/search${qs ? `?${qs}` : ''}`);
  },

  getAllEventsAdmin: (token) => request('/api/events/all', { token }),

  createEvent: (token, data) =>
    request('/api/events', {
      method: 'POST',
      token,
      body: data,
    }),

  updateEvent: (token, eventId, data) =>
    request(`/api/events/${eventId}`, {
      method: 'PUT',
      token,
      body: data,
    }),

  deleteEvent: (token, eventId) =>
    request(`/api/events/${eventId}`, {
      method: 'DELETE',
      token,
    }),

  addSeats: (token, eventId, seats) =>
    request(`/api/events/${eventId}/add-seats`, {
      method: 'POST',
      token,
      body: { seats },
    }),

  bookTickets: (token, eventId, tickets) =>
    request(`/api/events/${eventId}/book`, {
      method: 'POST',
      token,
      body: { tickets },
    }),

  getMyBookings: (token) => request('/api/bookings/me', { token }),

  cancelBooking: (token, bookingId) =>
    request(`/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
      token,
    }),
};
