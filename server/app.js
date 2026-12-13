import express from 'express';
import { ObjectId } from 'mongodb';
import { requireAdmin, requireAuth, signAuthToken } from './auth.js';
import {
  hashPassword,
  serializeBooking,
  serializeEvent,
  serializeUser,
  verifyPassword,
} from './db.js';
import {
  calculateTotalPrice,
  canCancelBooking,
  isEventBookable,
  validateAuthInput,
  validateEventInput,
  validateSeatsToAdd,
  validateTicketCount,
} from './rules.js';

function parseObjectId(raw) {
  if (typeof raw !== 'string' || !/^[a-fA-F0-9]{24}$/.test(raw)) return null;
  return new ObjectId(raw);
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const DEFAULT_CATEGORY_IMAGES = {
  concert: '/src/assets/images/venue_ncpa_mumbai_1797165505550.jpg',
  conference: '/src/assets/images/venue_bic_bengaluru_1797165504107.jpg',
  sports: '/src/assets/images/venue_chinnaswamy_bengaluru_1797165506112.jpg',
  theatre: '/src/assets/images/venue_kamani_delhi_1797165505282.jpg',
};

export function createApp(db) {
  const { users, events, bookings } = db;
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', database: 'mongodb' });
  });

  // --- Auth Routes ---

  app.get(
    '/api/auth/admin-status',
    asyncHandler(async (_req, res) => {
      const count = await users.countDocuments({ role: 'admin' });
      res.json({ hasAdmin: count > 0 });
    })
  );

  app.post(
    '/api/auth/admin-setup',
    asyncHandler(async (req, res) => {
      const parsed = validateAuthInput(req.body ?? {}, true);
      if (!parsed.valid) {
        res.status(400).json({ error: parsed.error });
        return;
      }

      const existingAdmin = await users.findOne({ role: 'admin' }, { projection: { _id: 1 } });
      if (existingAdmin) {
        res.status(403).json({ error: 'An organizer admin account has already been configured.' });
        return;
      }

      const existingEmail = await users.findOne(
        { email: parsed.email },
        { projection: { _id: 1 } }
      );
      if (existingEmail) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const now = new Date().toISOString();
      const doc = {
        name: parsed.name,
        email: parsed.email,
        password_hash: hashPassword(parsed.password),
        role: 'admin',
        created_at: now,
      };

      try {
        const result = await users.insertOne(doc);
        const safeUser = serializeUser({ ...doc, _id: result.insertedId });
        const token = signAuthToken(safeUser);
        res.status(201).json({ token, user: safeUser });
      } catch (err) {
        if (err?.code === 11000) {
          if (err?.keyPattern?.role) {
            res.status(403).json({ error: 'An organizer admin account has already been configured.' });
            return;
          }
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }
        throw err;
      }
    })
  );

  app.post(
    '/api/auth/register',
    asyncHandler(async (req, res) => {
      const parsed = validateAuthInput(req.body ?? {}, true);
      if (!parsed.valid) {
        res.status(400).json({ error: parsed.error });
        return;
      }

      const existing = await users.findOne({ email: parsed.email }, { projection: { _id: 1 } });
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const now = new Date().toISOString();
      const doc = {
        name: parsed.name,
        email: parsed.email,
        password_hash: hashPassword(parsed.password),
        role: 'user',
        created_at: now,
      };

      try {
        const result = await users.insertOne(doc);
        const safeUser = serializeUser({ ...doc, _id: result.insertedId });
        const token = signAuthToken(safeUser);
        res.status(201).json({ token, user: safeUser });
      } catch (err) {
        if (err?.code === 11000) {
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }
        throw err;
      }
    })
  );

  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const user = await users.findOne({ email });
      if (!user || !verifyPassword(password, user.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const safeUser = serializeUser(user);
      const token = signAuthToken(safeUser);
      res.json({ token, user: safeUser });
    })
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const userOid = parseObjectId(req.user.sub);
      if (!userOid) {
        res.status(401).json({ error: 'Invalid authentication token.' });
        return;
      }
      const user = await users.findOne({ _id: userOid });
      if (!user) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }
      res.json({ user: serializeUser(user) });
    })
  );

  // --- Event Routes ---

  app.get(
    '/api/events',
    asyncHandler(async (_req, res) => {
      const now = new Date().toISOString();
      const docs = await events.find({ date_time: { $gt: now } }).sort({ date_time: 1 }).toArray();
      res.json({ events: docs.map(serializeEvent) });
    })
  );

  app.get(
    '/api/events/all',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const docs = await events.find({}).sort({ date_time: -1 }).toArray();
      res.json({ events: docs.map(serializeEvent) });
    })
  );

  app.get(
    '/api/events/search',
    asyncHandler(async (req, res) => {
      const now = new Date().toISOString();
      const filter = { date_time: { $gt: now } };

      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
      const venue = typeof req.query.venue === 'string' ? req.query.venue.trim() : '';
      const category =
        typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
      const startDate = typeof req.query.startDate === 'string' ? req.query.startDate.trim() : '';
      const endDate = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '';
      const minPriceRaw = typeof req.query.minPrice === 'string' ? req.query.minPrice.trim() : '';
      const maxPriceRaw = typeof req.query.maxPrice === 'string' ? req.query.maxPrice.trim() : '';

      if (q) {
        const qRegex = new RegExp(escapeRegex(q), 'i');
        filter.$or = [
          { name: qRegex },
          { venue: qRegex },
          { event_code: qRegex },
          { category: qRegex },
        ];
      }
      if (name) {
        filter.name = new RegExp(escapeRegex(name), 'i');
      }
      if (venue) {
        filter.venue = new RegExp(escapeRegex(venue), 'i');
      }
      if (category && category !== 'all') {
        filter.category = category;
      }
      if (startDate) {
        const parsedStart = Date.parse(startDate);
        if (Number.isNaN(parsedStart)) {
          res.status(400).json({ error: 'Invalid startDate filter.' });
          return;
        }
        const startIso = new Date(parsedStart).toISOString();
        filter.date_time.$gte = startIso;
      }
      if (endDate) {
        const normalizedEnd = /^\d{4}-\d{2}-\d{2}$/.test(endDate)
          ? `${endDate}T23:59:59.999Z`
          : endDate;
        const parsedEnd = Date.parse(normalizedEnd);
        if (Number.isNaN(parsedEnd)) {
          res.status(400).json({ error: 'Invalid endDate filter.' });
          return;
        }
        filter.date_time.$lte = new Date(parsedEnd).toISOString();
      }
      if (minPriceRaw !== '' || maxPriceRaw !== '') {
        filter.ticket_price = {};
        if (minPriceRaw !== '') {
          const minPrice = Number(minPriceRaw);
          if (!Number.isFinite(minPrice) || minPrice < 0) {
            res.status(400).json({ error: 'minPrice must be a non-negative number.' });
            return;
          }
          filter.ticket_price.$gte = minPrice;
        }
        if (maxPriceRaw !== '') {
          const maxPrice = Number(maxPriceRaw);
          if (!Number.isFinite(maxPrice) || maxPrice < 0) {
            res.status(400).json({ error: 'maxPrice must be a non-negative number.' });
            return;
          }
          filter.ticket_price.$lte = maxPrice;
        }
      }

      const docs = await events.find(filter).sort({ date_time: 1 }).toArray();
      res.json({ events: docs.map(serializeEvent) });
    })
  );

  app.post(
    '/api/events',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const validated = validateEventInput(req.body ?? {});
      if (!validated.valid) {
        res.status(400).json({ error: validated.error });
        return;
      }

      const { data } = validated;
      const duplicate = await events.findOne(
        { event_code: data.event_code },
        { collation: { locale: 'en', strength: 2 }, projection: { _id: 1 } }
      );
      if (duplicate) {
        res.status(409).json({ error: `Event code "${data.event_code}" is already in use.` });
        return;
      }

      const now = new Date().toISOString();
      const imageUrl = data.image_url || DEFAULT_CATEGORY_IMAGES[data.category] || '';
      const doc = {
        event_code: data.event_code,
        name: data.name,
        venue: data.venue,
        category: data.category,
        date_time: data.date_time,
        ticket_price: data.ticket_price,
        seats_available: data.seats_available,
        description: data.description ?? '',
        image_url: imageUrl,
        created_at: now,
        updated_at: now,
      };

      try {
        const result = await events.insertOne(doc);
        res.status(201).json({ event: serializeEvent({ ...doc, _id: result.insertedId }) });
      } catch (err) {
        if (err?.code === 11000) {
          res.status(409).json({ error: `Event code "${data.event_code}" is already in use.` });
          return;
        }
        throw err;
      }
    })
  );

  app.put(
    '/api/events/:id',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const eventId = parseObjectId(req.params.id);
      if (!eventId) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
      }

      const existing = await events.findOne({ _id: eventId });
      if (!existing) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }

      const merged = {
        event_code: req.body?.event_code ?? existing.event_code,
        name: req.body?.name ?? existing.name,
        venue: req.body?.venue ?? existing.venue,
        category: req.body?.category ?? existing.category,
        date_time: req.body?.date_time ?? existing.date_time,
        ticket_price: req.body?.ticket_price ?? existing.ticket_price,
        seats_available: req.body?.seats_available ?? existing.seats_available,
        description: req.body?.description ?? existing.description,
        image_url: req.body?.image_url ?? existing.image_url,
      };

      const validated = validateEventInput(merged);
      if (!validated.valid) {
        res.status(400).json({ error: validated.error });
        return;
      }

      const { data } = validated;
      const duplicate = await events.findOne(
        { event_code: data.event_code, _id: { $ne: eventId } },
        { collation: { locale: 'en', strength: 2 }, projection: { _id: 1 } }
      );
      if (duplicate) {
        res.status(409).json({ error: `Event code "${data.event_code}" is already in use.` });
        return;
      }

      const now = new Date().toISOString();
      const imageUrl = data.image_url || DEFAULT_CATEGORY_IMAGES[data.category] || existing.image_url;

      try {
        const updated = await events.findOneAndUpdate(
          { _id: eventId },
          {
            $set: {
              event_code: data.event_code,
              name: data.name,
              venue: data.venue,
              category: data.category,
              date_time: data.date_time,
              ticket_price: data.ticket_price,
              seats_available: data.seats_available,
              description: data.description ?? '',
              image_url: imageUrl,
              updated_at: now,
            },
          },
          { returnDocument: 'after' }
        );
        res.json({ event: serializeEvent(updated) });
      } catch (err) {
        if (err?.code === 11000) {
          res.status(409).json({ error: `Event code "${data.event_code}" is already in use.` });
          return;
        }
        throw err;
      }
    })
  );

  app.delete(
    '/api/events/:id',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const eventId = parseObjectId(req.params.id);
      if (!eventId) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
      }

      const result = await events.deleteOne({ _id: eventId });
      if (result.deletedCount === 0) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      await bookings.deleteMany({ event_id: eventId });
      res.json({ deleted: true, id: eventId.toString() });
    })
  );

  app.post(
    '/api/events/:id/add-seats',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const eventId = parseObjectId(req.params.id);
      if (!eventId) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
      }

      const seatsCheck = validateSeatsToAdd(req.body?.seats);
      if (!seatsCheck.valid) {
        res.status(400).json({ error: seatsCheck.error });
        return;
      }

      const seatsToAdd = req.body.seats;
      const now = new Date().toISOString();
      const updated = await events.findOneAndUpdate(
        { _id: eventId },
        { $inc: { seats_available: seatsToAdd }, $set: { updated_at: now } },
        { returnDocument: 'after' }
      );

      if (!updated) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }

      res.json({ event: serializeEvent(updated) });
    })
  );

  // --- Booking Routes ---

  app.post(
    '/api/events/:id/book',
    requireAuth,
    asyncHandler(async (req, res) => {
      const eventId = parseObjectId(req.params.id);
      const userId = parseObjectId(req.user.sub);
      if (!eventId || !userId) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
      }

      const event = await events.findOne({ _id: eventId });
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }

      const bookableCheck = isEventBookable(event.date_time, event.seats_available);
      if (!bookableCheck.bookable) {
        const status = event.seats_available < 1 ? 409 : 400;
        res.status(status).json({ error: bookableCheck.error });
        return;
      }

      const requestedTickets = req.body?.tickets;
      const ticketCheck = validateTicketCount(requestedTickets, event.seats_available);
      if (!ticketCheck.valid) {
        const status =
          typeof requestedTickets === 'number' &&
          Number.isInteger(requestedTickets) &&
          requestedTickets > event.seats_available
            ? 409
            : 400;
        res.status(status).json({ error: ticketCheck.error });
        return;
      }

      const tickets = requestedTickets;
      const now = new Date().toISOString();

      const updatedEvent = await events.findOneAndUpdate(
        {
          _id: eventId,
          date_time: { $gt: now },
          seats_available: { $gte: tickets },
        },
        {
          $inc: { seats_available: -tickets },
          $set: { updated_at: now },
        },
        { returnDocument: 'after' }
      );

      if (!updatedEvent) {
        res.status(409).json({ error: 'Not enough seats available to complete booking.' });
        return;
      }

      const totalPrice = calculateTotalPrice(updatedEvent.ticket_price, tickets);
      const bookingDoc = {
        user_id: userId,
        event_id: eventId,
        tickets,
        total_price: totalPrice,
        booked_at: now,
        status: 'confirmed',
        cancelled_at: null,
      };

      try {
        const insertRes = await bookings.insertOne(bookingDoc);
        const createdBooking = serializeBooking(
          { ...bookingDoc, _id: insertRes.insertedId },
          updatedEvent
        );
        res.status(201).json({
          booking: createdBooking,
          event: serializeEvent(updatedEvent),
        });
      } catch (err) {
        await events.updateOne(
          { _id: eventId },
          { $inc: { seats_available: tickets }, $set: { updated_at: new Date().toISOString() } }
        );
        throw err;
      }
    })
  );

  app.get(
    '/api/bookings/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const userId = parseObjectId(req.user.sub);
      if (!userId) {
        res.status(401).json({ error: 'Invalid authentication token.' });
        return;
      }

      const bookingDocs = await bookings
        .find({ user_id: userId })
        .sort({ booked_at: -1, _id: -1 })
        .toArray();

      const eventIds = [...new Set(bookingDocs.map((b) => b.event_id.toString()))].map(
        (id) => new ObjectId(id)
      );
      const eventDocs =
        eventIds.length > 0 ? await events.find({ _id: { $in: eventIds } }).toArray() : [];
      const eventMap = new Map(eventDocs.map((ev) => [ev._id.toString(), ev]));

      res.json({
        bookings: bookingDocs.map((b) =>
          serializeBooking(b, eventMap.get(b.event_id.toString()))
        ),
      });
    })
  );

  app.post(
    '/api/bookings/:id/cancel',
    requireAuth,
    asyncHandler(async (req, res) => {
      const bookingId = parseObjectId(req.params.id);
      if (!bookingId) {
        res.status(400).json({ error: 'Invalid booking ID.' });
        return;
      }

      const existing = await bookings.findOne({ _id: bookingId });
      if (!existing) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }

      const eventDoc = await events.findOne({ _id: existing.event_id });
      if (!eventDoc) {
        res.status(404).json({ error: 'Associated event not found.' });
        return;
      }

      const cancelCheck = canCancelBooking(
        existing.status,
        eventDoc.date_time,
        existing.user_id.toString(),
        req.user.sub
      );
      if (!cancelCheck.allowed) {
        res.status(cancelCheck.statusCode).json({ error: cancelCheck.error });
        return;
      }

      const now = new Date().toISOString();
      const cancelledBooking = await bookings.findOneAndUpdate(
        { _id: bookingId, status: 'confirmed' },
        { $set: { status: 'cancelled', cancelled_at: now } },
        { returnDocument: 'after' }
      );

      if (!cancelledBooking) {
        res.status(409).json({ error: 'This booking has already been cancelled.' });
        return;
      }

      const updatedEvent = await events.findOneAndUpdate(
        { _id: existing.event_id },
        { $inc: { seats_available: existing.tickets }, $set: { updated_at: now } },
        { returnDocument: 'after' }
      );

      res.json({
        booking: serializeBooking(cancelledBooking, updatedEvent ?? eventDoc),
        event: serializeEvent(updatedEvent ?? eventDoc),
      });
    })
  );

  app.use((err, _req, res, _next) => {
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
