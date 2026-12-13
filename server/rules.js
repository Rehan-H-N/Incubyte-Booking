export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

export function normalizeEventCode(code) {
  return String(code ?? '').trim().toUpperCase();
}

export function calculateTotalPrice(ticketPrice, tickets) {
  return Math.round(ticketPrice * tickets * 100) / 100;
}

export function validateTicketCount(tickets, seatsAvailable) {
  if (typeof tickets !== 'number' || !Number.isFinite(tickets) || !Number.isInteger(tickets)) {
    return { valid: false, error: 'Ticket count must be a whole number.' };
  }
  if (tickets < 1) {
    return { valid: false, error: 'Ticket count must be at least 1.' };
  }
  if (tickets > seatsAvailable) {
    return {
      valid: false,
      error:
        seatsAvailable === 0
          ? 'This event is sold out.'
          : `Only ${seatsAvailable} seat${seatsAvailable === 1 ? '' : 's'} remaining.`,
    };
  }
  return { valid: true };
}

export function validateSeatsToAdd(seats) {
  if (typeof seats !== 'number' || !Number.isFinite(seats) || !Number.isInteger(seats) || seats < 1) {
    return { valid: false, error: 'Seats to add must be a whole number of at least 1.' };
  }
  return { valid: true };
}

export function isEventBookable(eventDateTime, seatsAvailable, nowMs = Date.now()) {
  const eventTime = Date.parse(eventDateTime);
  if (Number.isNaN(eventTime)) {
    return { bookable: false, error: 'Event date and time is invalid.' };
  }
  if (eventTime <= nowMs) {
    return { bookable: false, error: 'Past or already started events cannot be booked.' };
  }
  if (seatsAvailable < 1) {
    return { bookable: false, error: 'This event is sold out.' };
  }
  return { bookable: true };
}

export function canCancelBooking(
  bookingStatus,
  eventDateTime,
  bookingUserId,
  requesterUserId,
  nowMs = Date.now()
) {
  if (bookingUserId !== requesterUserId) {
    return {
      allowed: false,
      error: 'You are not authorized to cancel another user’s booking.',
      statusCode: 403,
    };
  }
  if (bookingStatus === 'cancelled') {
    return {
      allowed: false,
      error: 'This booking has already been cancelled.',
      statusCode: 409,
    };
  }
  const eventTime = Date.parse(eventDateTime);
  if (Number.isNaN(eventTime) || eventTime <= nowMs) {
    return {
      allowed: false,
      error: 'Bookings cannot be cancelled after the event has started.',
      statusCode: 400,
    };
  }
  return { allowed: true };
}

export function validateEventInput(input = {}) {
  const event_code = normalizeEventCode(input.event_code ?? '');
  const name = String(input.name ?? '').trim();
  const venue = String(input.venue ?? '').trim();
  const category = String(input.category ?? '').trim().toLowerCase();
  const date_time = String(input.date_time ?? '').trim();
  const description = input.description !== undefined ? String(input.description).trim() : '';
  const image_url = input.image_url !== undefined ? String(input.image_url).trim() : '';

  if (!event_code || event_code.length < 2 || event_code.length > 32) {
    return { valid: false, error: 'Event code must be between 2 and 32 characters.' };
  }
  if (!name || name.length < 2) {
    return { valid: false, error: 'Event name is required.' };
  }
  if (!venue || venue.length < 2) {
    return { valid: false, error: 'Venue is required.' };
  }
  if (!EVENT_CATEGORIES.includes(category)) {
    return {
      valid: false,
      error: `Category must be one of: ${EVENT_CATEGORIES.join(', ')}.`,
    };
  }
  const parsedDate = Date.parse(date_time);
  if (!date_time || Number.isNaN(parsedDate)) {
    return { valid: false, error: 'A valid ISO date and time is required.' };
  }
  const ticket_price = Number(input.ticket_price);
  if (!Number.isFinite(ticket_price) || ticket_price < 0) {
    return { valid: false, error: 'Ticket price must be a non-negative number.' };
  }
  const seats_available = Number(input.seats_available);
  if (
    !Number.isFinite(seats_available) ||
    !Number.isInteger(seats_available) ||
    seats_available < 0
  ) {
    return { valid: false, error: 'Seats available must be a whole number of 0 or more.' };
  }
  if (image_url && !image_url.startsWith('/src/assets/images/') && !/^https?:\/\//i.test(image_url)) {
    return { valid: false, error: 'Image URL must be an http(s) URL or local asset path.' };
  }

  return {
    valid: true,
    data: {
      event_code,
      name,
      venue,
      category,
      date_time: new Date(parsedDate).toISOString(),
      ticket_price: Math.round(ticket_price * 100) / 100,
      seats_available,
      description,
      image_url,
    },
  };
}

export function validateAuthInput(input = {}, requireName = false) {
  const name = String(input.name ?? '').trim();
  const email = String(input.email ?? '').trim().toLowerCase();
  const password = String(input.password ?? '');

  if (requireName && name.length < 2) {
    return { valid: false, error: 'Name must be at least 2 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { valid: false, error: 'Please provide a valid email address.' };
  }
  if (password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  return { valid: true, name, email, password };
}
