import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp } from './app.js';
import { initDatabase } from './db.js';

let tmpDir;
let db;
let server;
let baseUrl;

let adminToken = '';
let userToken = '';
let secondUserToken = '';

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ibs-mongo-test-'));
  db = await initDatabase({ dbPath: tmpDir, seed: false, uri: '' });
  const app = createApp(db);

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(() => resolve()));
  if (db) {
    await db.close();
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function api(endpoint, options = {}) {
  const headers = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('auth: admin bootstrap claims once and locks subsequent attempts', async () => {
  const health = await api('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.database, 'mongodb');

  const statusBefore = await api('/api/auth/admin-status');
  assert.equal(statusBefore.status, 200);
  assert.equal(statusBefore.data.hasAdmin, false);

  const setup = await api('/api/auth/admin-setup', {
    method: 'POST',
    body: { name: 'IBS Admin', email: 'admin@ibs.test', password: 'AdminPassword123' },
  });
  assert.equal(setup.status, 201);
  assert.equal(setup.data.user.role, 'admin');
  adminToken = setup.data.token;

  const secondSetup = await api('/api/auth/admin-setup', {
    method: 'POST',
    body: { name: 'Rogue', email: 'rogue@ibs.test', password: 'Password123' },
  });
  assert.equal(secondSetup.status, 403);
});

test('auth: register and login users with JWT, reject duplicate email and wrong password', async () => {
  const reg1 = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Priya Nair', email: 'priya@example.com', password: 'PriyaPassword123' },
  });
  assert.equal(reg1.status, 201);
  assert.equal(reg1.data.user.role, 'user');
  userToken = reg1.data.token;

  const regDup = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Priya Two', email: 'PRIYA@example.com', password: 'PriyaPassword123' },
  });
  assert.equal(regDup.status, 409);

  const reg2 = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Rohan Verma', email: 'rohan@example.com', password: 'RohanPassword123' },
  });
  assert.equal(reg2.status, 201);
  secondUserToken = reg2.data.token;

  const badLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'priya@example.com', password: 'WrongPassword' },
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'priya@example.com', password: 'PriyaPassword123' },
  });
  assert.equal(goodLogin.status, 200);
  assert.ok(goodLogin.data.token);
});

test('events: admin-only mutations, unique event_code, upcoming list, and multi-criteria search', async () => {
  const futureDate1 = new Date(Date.now() + 7 * 86400_000).toISOString();
  const futureDate2 = new Date(Date.now() + 20 * 86400_000).toISOString();
  const pastDate = new Date(Date.now() - 2 * 86400_000).toISOString();

  const forbiddenCreate = await api('/api/events', {
    method: 'POST',
    token: userToken,
    body: {
      event_code: 'USR-01',
      name: 'User Attempt',
      venue: 'Kamani Auditorium, New Delhi',
      category: 'concert',
      date_time: futureDate1,
      ticket_price: 999,
      seats_available: 10,
    },
  });
  assert.equal(forbiddenCreate.status, 403);

  const create1 = await api('/api/events', {
    method: 'POST',
    token: adminToken,
    body: {
      event_code: 'con-01',
      name: 'Mumbai Classical Night',
      venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
      category: 'concert',
      date_time: futureDate1,
      ticket_price: 1500,
      seats_available: 10,
    },
  });
  assert.equal(create1.status, 201);
  assert.equal(create1.data.event.event_code, 'CON-01');

  const dupCode = await api('/api/events', {
    method: 'POST',
    token: adminToken,
    body: {
      event_code: 'CON-01',
      name: 'Duplicate Code Event',
      venue: 'Indira Gandhi Pratishthan, Lucknow',
      category: 'concert',
      date_time: futureDate2,
      ticket_price: 1800,
      seats_available: 50,
    },
  });
  assert.equal(dupCode.status, 409);

  const create2 = await api('/api/events', {
    method: 'POST',
    token: adminToken,
    body: {
      event_code: 'CNF-02',
      name: 'Bengaluru Tech Forum',
      venue: 'Bangalore International Centre, Bengaluru',
      category: 'conference',
      date_time: futureDate2,
      ticket_price: 3000,
      seats_available: 30,
    },
  });
  assert.equal(create2.status, 201);

  const createPast = await api('/api/events', {
    method: 'POST',
    token: adminToken,
    body: {
      event_code: 'OLD-99',
      name: 'Past Repertory Night',
      venue: 'Kamani Auditorium, New Delhi',
      category: 'theatre',
      date_time: pastDate,
      ticket_price: 750,
      seats_available: 20,
    },
  });
  assert.equal(createPast.status, 201);

  const upcoming = await api('/api/events');
  assert.equal(upcoming.status, 200);
  assert.equal(upcoming.data.events.length, 2);
  assert.deepEqual(
    upcoming.data.events.map((e) => e.event_code),
    ['CON-01', 'CNF-02']
  );

  const searchByPriceAndCat = await api(
    '/api/events/search?minPrice=2000&maxPrice=4000&category=conference'
  );
  assert.equal(searchByPriceAndCat.status, 200);
  assert.equal(searchByPriceAndCat.data.events.length, 1);
  assert.equal(searchByPriceAndCat.data.events[0].event_code, 'CNF-02');

  const searchByVenue = await api('/api/events/search?venue=Mumbai');
  assert.equal(searchByVenue.data.events.length, 1);
  assert.equal(searchByVenue.data.events[0].event_code, 'CON-01');

  const searchByDateRange = await api(
    `/api/events/search?startDate=${encodeURIComponent(futureDate2.slice(0, 10))}`
  );
  assert.equal(searchByDateRange.data.events.length, 1);
  assert.equal(searchByDateRange.data.events[0].event_code, 'CNF-02');

  const regexMetaSearch = await api('/api/events/search?q=' + encodeURIComponent('NCPA (Main) [.*'));
  assert.equal(regexMetaSearch.status, 200);
  assert.equal(regexMetaSearch.data.events.length, 0);

  const invalidIdUpdate = await api('/api/events/not-a-valid-objectid', {
    method: 'PUT',
    token: adminToken,
    body: { ticket_price: 1000 },
  });
  assert.equal(invalidIdUpdate.status, 400);

  const conflictUpdate = await api(`/api/events/${create2.data.event.id}`, {
    method: 'PUT',
    token: adminToken,
    body: { event_code: 'CON-01' },
  });
  assert.equal(conflictUpdate.status, 409);

  const validUpdate = await api(`/api/events/${create1.data.event.id}`, {
    method: 'PUT',
    token: adminToken,
    body: { ticket_price: 1650 },
  });
  assert.equal(validUpdate.status, 200);
  assert.equal(validUpdate.data.event.ticket_price, 1650);

  const addSeats = await api(`/api/events/${create1.data.event.id}/add-seats`, {
    method: 'POST',
    token: adminToken,
    body: { seats: 5 },
  });
  assert.equal(addSeats.status, 200);
  assert.equal(addSeats.data.event.seats_available, 15);
});

test('bookings: ticket validation, past event rejection, price snapshot, owner-only & single cancel', async () => {
  const allEvents = await api('/api/events/all', { token: adminToken });
  const concert = allEvents.data.events.find((e) => e.event_code === 'CON-01');
  const pastEvent = allEvents.data.events.find((e) => e.event_code === 'OLD-99');

  const pastBook = await api(`/api/events/${pastEvent.id}/book`, {
    method: 'POST',
    token: userToken,
    body: { tickets: 1 },
  });
  assert.equal(pastBook.status, 400);

  for (const invalidTickets of [0, -2, 1.5, 999]) {
    const res = await api(`/api/events/${concert.id}/book`, {
      method: 'POST',
      token: userToken,
      body: { tickets: invalidTickets },
    });
    assert.ok(res.status === 400 || res.status === 409);
  }

  const afterInvalid = await api('/api/events');
  assert.equal(afterInvalid.data.events.find((e) => e.id === concert.id).seats_available, 15);

  const book = await api(`/api/events/${concert.id}/book`, {
    method: 'POST',
    token: userToken,
    body: { tickets: 3 },
  });
  assert.equal(book.status, 201);
  assert.equal(book.data.booking.tickets, 3);
  assert.equal(book.data.booking.total_price, 4950);
  assert.equal(book.data.booking.status, 'confirmed');
  assert.equal(book.data.event.seats_available, 12);

  await api(`/api/events/${concert.id}`, {
    method: 'PUT',
    token: adminToken,
    body: { ticket_price: 2500 },
  });

  const myBookings = await api('/api/bookings/me', { token: userToken });
  assert.equal(myBookings.status, 200);
  assert.equal(myBookings.data.bookings.length, 1);
  assert.equal(myBookings.data.bookings[0].total_price, 4950);

  const otherCancel = await api(`/api/bookings/${book.data.booking.id}/cancel`, {
    method: 'POST',
    token: secondUserToken,
  });
  assert.equal(otherCancel.status, 403);

  const cancel = await api(`/api/bookings/${book.data.booking.id}/cancel`, {
    method: 'POST',
    token: userToken,
  });
  assert.equal(cancel.status, 200);
  assert.equal(cancel.data.booking.status, 'cancelled');
  assert.equal(cancel.data.event.seats_available, 15);

  const cancelTwice = await api(`/api/bookings/${book.data.booking.id}/cancel`, {
    method: 'POST',
    token: userToken,
  });
  assert.equal(cancelTwice.status, 409);

  const del = await api(`/api/events/${pastEvent.id}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(del.status, 200);
});
