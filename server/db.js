import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const parts = String(storedHash).split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function serializeUser(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    created_at: doc.created_at,
  };
}

export function serializeEvent(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    event_code: doc.event_code,
    name: doc.name,
    venue: doc.venue,
    category: doc.category,
    date_time: doc.date_time,
    ticket_price: doc.ticket_price,
    seats_available: doc.seats_available,
    description: doc.description ?? '',
    image_url: doc.image_url ?? '',
    created_at: doc.created_at,
    updated_at: doc.updated_at,
  };
}

export function serializeBooking(bookingDoc, eventDoc) {
  if (!bookingDoc) return null;
  return {
    id: bookingDoc._id.toString(),
    user_id: bookingDoc.user_id.toString(),
    event_id: bookingDoc.event_id.toString(),
    tickets: bookingDoc.tickets,
    total_price: bookingDoc.total_price,
    booked_at: bookingDoc.booked_at,
    status: bookingDoc.status,
    cancelled_at: bookingDoc.cancelled_at ?? null,
    event_code: eventDoc?.event_code ?? '',
    event_name: eventDoc?.name ?? '',
    venue: eventDoc?.venue ?? '',
    category: eventDoc?.category ?? '',
    date_time: eventDoc?.date_time ?? '',
    ticket_price: eventDoc?.ticket_price ?? 0,
  };
}

function daysFromNowIso(days, hourUtc, minuteUtc = 0) {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  d.setUTCHours(hourUtc, minuteUtc, 0, 0);
  return d.toISOString();
}

export async function seedSampleEvents(eventsCollection) {
  const existingCount = await eventsCollection.countDocuments();
  if (existingCount > 0) return;

  const now = new Date().toISOString();
  const sampleEvents = [
    {
      event_code: 'CON-2027-01',
      name: 'Monsoon Raga & Symphony Evening',
      venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
      category: 'concert',
      date_time: daysFromNowIso(14, 14, 0),
      ticket_price: 1499,
      seats_available: 140,
      description:
        'An acoustic evening of Hindustani classical ragas and symphonic strings in Nariman Point’s teakwood main auditorium.',
      image_url: '/src/assets/images/venue_ncpa_mumbai_1797165505550.jpg',
    },
    {
      event_code: 'CNF-2027-02',
      name: 'India Systems & Design Colloquium',
      venue: 'Bangalore International Centre, Bengaluru',
      category: 'conference',
      date_time: daysFromNowIso(21, 4, 30),
      ticket_price: 2999,
      seats_available: 65,
      description:
        'Full-day practitioner symposium in Domlur examining resilient distributed architecture, civic design systems, and engineering craft.',
      image_url: '/src/assets/images/venue_bic_bengaluru_1797165504107.jpg',
    },
    {
      event_code: 'SPT-2027-03',
      name: 'Bengaluru T20 Floodlight Derby',
      venue: 'M. Chinnaswamy Stadium, Bengaluru',
      category: 'sports',
      date_time: daysFromNowIso(28, 13, 30),
      ticket_price: 1800,
      seats_available: 320,
      description:
        'Evening T20 championship clash under full stadium floodlights in the heart of Cubbon Park.',
      image_url: '/src/assets/images/venue_chinnaswamy_bengaluru_1797165506112.jpg',
    },
    {
      event_code: 'THT-2027-04',
      name: 'Dastaan-e-Dilli (Repertory Premiere)',
      venue: 'Kamani Auditorium, New Delhi',
      category: 'theatre',
      date_time: daysFromNowIso(35, 13, 30),
      ticket_price: 850,
      seats_available: 42,
      description:
        'Opening-season stage drama presented at Mandi House in intimate chiaroscuro lighting by the Delhi repertory ensemble.',
      image_url: '/src/assets/images/venue_kamani_delhi_1797165505282.jpg',
    },
    {
      event_code: 'CON-2027-05',
      name: 'Awadh Classical & Sitar Gala',
      venue: 'Indira Gandhi Pratishthan, Lucknow',
      category: 'concert',
      date_time: daysFromNowIso(42, 14, 0),
      ticket_price: 2200,
      seats_available: 0,
      description:
        'Sold-out Gomti Nagar cultural showcase uniting classical vocalists, sitar virtuosos, and percussion soloists for one night.',
      image_url: '/src/assets/images/venue_igp_lucknow_1797165506362.jpg',
    },
    {
      event_code: 'CNF-2027-06',
      name: 'National Applied AI & Security Forum',
      venue: 'Bharat Mandapam, New Delhi',
      category: 'conference',
      date_time: daysFromNowIso(50, 4, 30),
      ticket_price: 3500,
      seats_available: 88,
      description:
        'Technical keynotes and architecture workshops at Pragati Maidan focused on applied cryptography, systems reliability, and verification.',
      image_url: '/src/assets/images/venue_bharat_mandapam_delhi_1797165505859.jpg',
    },
    {
      event_code: 'THT-2026-ARC',
      name: 'Juhu Monsoon Theatre Showcase',
      venue: 'Prithvi Theatre, Mumbai',
      category: 'theatre',
      date_time: daysFromNowIso(-10, 13, 30),
      ticket_price: 750,
      seats_available: 18,
      description: 'Archived repertory performance from the previous season in Juhu.',
      image_url: '/src/assets/images/venue_kamani_delhi_1797165505282.jpg',
    },
  ];

  await eventsCollection.insertMany(
    sampleEvents.map((ev) => ({
      ...ev,
      created_at: now,
      updated_at: now,
    }))
  );
}

export async function initDatabase(options = {}) {
  const configuredUri = options.uri ?? process.env.MONGODB_URI?.trim();
  const dbName = options.dbName ?? (process.env.MONGODB_DB_NAME?.trim() || 'incubyte_booking_show');

  let mongoServer = null;
  let uri = configuredUri;

  if (!uri) {
    const dbPath = path.resolve(
      options.dbPath ?? process.env.MONGO_DATA_DIR?.trim() ?? path.join(process.cwd(), 'data', 'mongodb')
    );
    fs.mkdirSync(dbPath, { recursive: true });
    mongoServer = await MongoMemoryServer.create({
      instance: {
        dbPath,
        storageEngine: 'wiredTiger',
      },
    });
    uri = mongoServer.getUri();
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);

  const users = db.collection('users');
  const events = db.collection('events');
  const bookings = db.collection('bookings');

  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    users.createIndex(
      { role: 1 },
      { unique: true, partialFilterExpression: { role: 'admin' } }
    ),
    events.createIndex(
      { event_code: 1 },
      { unique: true, collation: { locale: 'en', strength: 2 } }
    ),
    events.createIndex({ date_time: 1 }),
    events.createIndex({ category: 1 }),
    bookings.createIndex({ user_id: 1, booked_at: -1 }),
    bookings.createIndex({ event_id: 1 }),
  ]);

  const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envAdminPassword = process.env.ADMIN_PASSWORD;
  if (envAdminEmail && envAdminPassword) {
    const existingAdmin = await users.findOne({ role: 'admin' });
    if (!existingAdmin) {
      const now = new Date().toISOString();
      await users.updateOne(
        { email: envAdminEmail },
        {
          $set: {
            role: 'admin',
            password_hash: hashPassword(envAdminPassword),
          },
          $setOnInsert: {
            name: 'IBS Admin',
            email: envAdminEmail,
            created_at: now,
          },
        },
        { upsert: true }
      );
    }
  }

  if (options.seed !== false) {
    await seedSampleEvents(events);
  }

  return {
    client,
    db,
    users,
    events,
    bookings,
    async close() {
      await client.close();
      if (mongoServer) {
        await mongoServer.stop();
      }
    },
  };
}
