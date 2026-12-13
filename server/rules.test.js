import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTotalPrice,
  canCancelBooking,
  isEventBookable,
  normalizeEventCode,
  validateAuthInput,
  validateEventInput,
  validateSeatsToAdd,
  validateTicketCount,
} from './rules.js';

test('normalizeEventCode trims whitespace and uppercases code', () => {
  assert.equal(normalizeEventCode('  con-2027-01 '), 'CON-2027-01');
});

test('validateTicketCount enforces whole integer >= 1 and <= seatsAvailable', () => {
  assert.deepEqual(validateTicketCount(2, 10), { valid: true });
  assert.equal(validateTicketCount(0, 10).valid, false);
  assert.equal(validateTicketCount(-3, 10).valid, false);
  assert.equal(validateTicketCount(1.5, 10).valid, false);
  assert.equal(validateTicketCount('2', 10).valid, false);
  assert.equal(validateTicketCount(Number.NaN, 10).valid, false);
  assert.equal(validateTicketCount(11, 10).valid, false);
  assert.equal(validateTicketCount(1, 0).valid, false);
});

test('calculateTotalPrice multiplies unit price by ticket count cleanly', () => {
  assert.equal(calculateTotalPrice(1499, 2), 2998);
  assert.equal(calculateTotalPrice(499.5, 3), 1498.5);
  assert.equal(calculateTotalPrice(0, 4), 0);
});

test('isEventBookable rejects past, started, and sold-out events', () => {
  const now = Date.parse('2027-01-10T12:00:00Z');
  assert.equal(isEventBookable('2027-01-11T12:00:00Z', 5, now).bookable, true);
  assert.equal(isEventBookable('2027-01-10T12:00:00Z', 5, now).bookable, false);
  assert.equal(isEventBookable('2027-01-09T12:00:00Z', 5, now).bookable, false);
  assert.equal(isEventBookable('2027-01-11T12:00:00Z', 0, now).bookable, false);
});

test('canCancelBooking enforces owner, single cancellation, and before event start', () => {
  const now = Date.parse('2027-01-10T12:00:00Z');
  const futureEvent = '2027-01-15T19:00:00Z';
  const pastEvent = '2027-01-09T19:00:00Z';

  assert.deepEqual(canCancelBooking('confirmed', futureEvent, 1, 1, now), { allowed: true });

  const wrongUser = canCancelBooking('confirmed', futureEvent, 1, 2, now);
  assert.equal(wrongUser.allowed, false);
  assert.equal(wrongUser.statusCode, 403);

  const alreadyCancelled = canCancelBooking('cancelled', futureEvent, 1, 1, now);
  assert.equal(alreadyCancelled.allowed, false);
  assert.equal(alreadyCancelled.statusCode, 409);

  const startedEvent = canCancelBooking('confirmed', pastEvent, 1, 1, now);
  assert.equal(startedEvent.allowed, false);
  assert.equal(startedEvent.statusCode, 400);
});

test('validateEventInput validates required fields, category, price, seats, and date', () => {
  const valid = validateEventInput({
    event_code: 'CON-2027-01',
    name: 'Monsoon Raga Evening',
    venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
    category: 'concert',
    date_time: '2027-03-15T14:00:00Z',
    ticket_price: 1499,
    seats_available: 120,
  });
  assert.equal(valid.valid, true);

  const badPrice = validateEventInput({
    event_code: 'CON-2027-01',
    name: 'Monsoon Raga Evening',
    venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
    category: 'concert',
    date_time: '2027-03-15T14:00:00Z',
    ticket_price: -5,
    seats_available: 120,
  });
  assert.equal(badPrice.valid, false);

  const fractionalSeats = validateEventInput({
    event_code: 'CON-2027-01',
    name: 'Monsoon Raga Evening',
    venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
    category: 'concert',
    date_time: '2027-03-15T14:00:00Z',
    ticket_price: 1499,
    seats_available: 12.5,
  });
  assert.equal(fractionalSeats.valid, false);
});

test('validateSeatsToAdd enforces whole integer >= 1', () => {
  assert.equal(validateSeatsToAdd(50).valid, true);
  assert.equal(validateSeatsToAdd(0).valid, false);
  assert.equal(validateSeatsToAdd(-10).valid, false);
  assert.equal(validateSeatsToAdd(2.5).valid, false);
});

test('validateAuthInput validates email, password length, and registration name', () => {
  assert.equal(
    validateAuthInput({ name: 'Aarav Sharma', email: 'aarav@example.com', password: 'password123' }, true).valid,
    true
  );
  assert.equal(
    validateAuthInput({ name: '', email: 'aarav@example.com', password: 'password123' }, true).valid,
    false
  );
  assert.equal(
    validateAuthInput({ email: 'not-an-email', password: 'password123' }, false).valid,
    false
  );
  assert.equal(
    validateAuthInput({ email: 'aarav@example.com', password: '123' }, false).valid,
    false
  );
});
