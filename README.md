# Incubyte Booking Show (IBS) — Event Ticket Booking System

Incubyte Booking Show (IBS) is a full-stack Event Ticket Booking System built using **Kata TDD (Red–Green–Refactor)** on a pure JavaScript stack:

- **Frontend**: React, HTML5, CSS3
- **Backend**: Node.js, Express.js, REST APIs
- **Authentication**: JWT (`jsonwebtoken`) + salted `scrypt` password hashing
- **Database**: MongoDB (`mongodb` official driver, connecting via `MONGODB_URI` or a persistent local WiredTiger MongoDB instance at `MONGO_DATA_DIR`)

## Features

- **User Authentication & Role-Based Access**:
  - Account registration and login (`POST /api/auth/register`, `POST /api/auth/login`) with salted `scrypt` password hashing and signed JWT Bearer tokens.
  - One-time organizer admin bootstrap (`POST /api/auth/admin-setup`, or via `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables) that locks automatically once claimed.
- **Event Catalog & Multi-Criteria Search**:
  - Public catalog of upcoming events (`GET /api/events`) across Mumbai, Bengaluru, New Delhi, and Lucknow, priced in Indian Rupees (`₹`), excluding past events.
  - Multi-parameter search (`GET /api/events/search`) by keyword (`q`), event name, venue, category (`concert`, `conference`, `sports`, `theatre`), date range (`startDate`, `endDate`), and price range (`minPrice`, `maxPrice`).
- **Transactional Ticket Booking & Cancellation**:
  - Atomic booking transactions (`POST /api/events/:id/book`) validating whole ticket counts (`>= 1` and `<= seats_available`), rejecting past or sold-out events, and recording the unit price snapshot at booking time.
  - Personal booking history (`GET /api/bookings/me`) and owner-only cancellation (`POST /api/bookings/:id/cancel`) prior to event start, returning seats atomically and preventing duplicate cancellations.
- **Organizer Admin Management**:
  - Create, update, delete events (`POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`) with case-insensitive unique `event_code` enforcement.
  - Expand available seat inventory (`POST /api/events/:id/add-seats`).

## Local Setup & Running

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (optional — defaults work out of the box):
   Copy `.env.example` to `.env` and adjust `MONGODB_URI` (or `MONGO_DATA_DIR`), `JWT_SECRET`, or optional `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
3. Start the full-stack server (Express REST API + React SPA on port `3000`):
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser. On first launch, use **Sign In → Admin Setup** to claim the organizer admin account, or register a standard user account.

### Production Build

```bash
npm run build
NODE_ENV=production npm start
```

## API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a standard user account |
| `POST` | `/api/auth/login` | Public | Authenticate and receive JWT token |
| `GET` | `/api/auth/admin-status` | Public | Check whether an admin account exists |
| `POST` | `/api/auth/admin-setup` | First-run only | One-time atomic organizer admin setup |
| `GET` | `/api/events` | Public | List all upcoming events |
| `GET` | `/api/events/search` | Public | Filter upcoming events (`q`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`) |
| `GET` | `/api/events/all` | Admin | List all events including past events |
| `POST` | `/api/events` | Admin | Create a new event (enforces unique `event_code`) |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats to an event |
| `POST` | `/api/events/:id/book` | Authenticated | Reserve tickets atomically |
| `GET` | `/api/bookings/me` | Authenticated | View current user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Authenticated (Owner) | Cancel a confirmed booking before event start |

## Kata TDD Test Report

Run the native Node.js test suite:

```bash
npm test
```

Latest verified test run (`node --test server/*.test.js`):

- **12 / 12 tests passing** (0 failed, 0 skipped):
  - **Domain & Business Rules (`server/rules.test.js`, 8 tests)**:
    - `normalizeEventCode` trims and uppercases event codes
    - `validateTicketCount` enforces whole integers `>= 1` and `<= seatsAvailable`
    - `calculateTotalPrice` maintains exact 2-decimal currency precision
    - `isEventBookable` rejects past, started, and sold-out events
    - `canCancelBooking` enforces booking ownership (`403`), prevents double cancellation (`409`), and rejects cancellations after event start (`400`)
    - `validateEventInput`, `validateSeatsToAdd`, and `validateAuthInput` enforce required fields and bounds
  - **REST API Integration (`server/api.test.js`, 4 end-to-end suites)**:
    - One-time admin bootstrap & lock enforcement (`201` then `403`)
    - User registration, duplicate email rejection (`409`), invalid login (`401`), and valid JWT login (`200`)
    - Admin-only event CRUD, case-insensitive duplicate `event_code` rejection (`409`), past event exclusion from `GET /api/events`, multi-filter `GET /api/events/search`, and `add-seats`
    - Transactional booking, invalid ticket counts leaving `seats_available` unchanged, past event booking rejection (`400`), historical price snapshot preservation, cross-user cancel prevention (`403`), seat restoration on cancel, and double-cancel rejection (`409`)

## My AI Usage

- **AI Tools Used**: AI coding assistant integrated into the development workflow.
- **How AI Was Used**:
  - Followed Kata TDD (Red–Green–Refactor): authored pure JavaScript domain tests (`server/rules.test.js`) and HTTP API integration tests (`server/api.test.js`) before implementing `server/rules.js`, `server/db.js`, `server/auth.js`, and `server/app.js`.
  - Built the React SPA using plain JavaScript, semantic HTML5, and custom CSS3 (`src/index.css`) without external CSS frameworks, and verified desktop and mobile layouts in headless Chromium.
- **Reflection on Workflow Impact**:
  - Writing the test suite first clarified edge cases (fractional ticket rejection, case-insensitive unique event codes, historical price preservation, and double-cancellation handling) before writing any route handlers.
