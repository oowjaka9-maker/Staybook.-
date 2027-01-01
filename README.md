# Staybook — hotel booking marketplace

A responsive hotel booking marketplace starter with a minimal design, account registration/login, hotel search, booking creation, booking history, admin endpoints and configurable commission accounting.

## Run locally
Requires Node.js 18 or newer. No third-party npm packages are required.

```bash
npm start
```
Open http://localhost:3000

## Demo data
Four sample hotels are preloaded on first launch. Data is stored in `data.json` and is created automatically.

## Commission
Default platform commission is 12%. Change it with:
```bash
COMMISSION_RATE=15 npm start
```
The booking record stores `total`, `commission` and `hostPayout` (gross less platform commission). Commission is currently an accounting calculation, not a payment transfer.

## Important: before accepting real customers/payments
This is a functional MVP/demo, not a production-ready booking and payment service. Payment processing is intentionally not simulated as a real charge. Before launch:
1. Integrate a payment provider such as Stripe Connect (or a provider available in your country), implement webhooks, refunds, payout schedules and identity/KYC checks.
2. Replace the demo overlap check with a transactional database reservation/room-inventory model. The starter currently treats each sample property as one bookable inventory unit.
3. Use PostgreSQL, secure cookie sessions, CSRF protection, rate limiting, email verification, password reset, audit logs, backups and monitoring.
4. Create proper hotel/host onboarding, room types, per-room availability, cancellation policies, taxes, fees and customer support.
5. Configure HTTPS, a unique `SESSION_SECRET`, environment variables and a production hosting provider.
6. Create the first admin user by registering normally, then change that user's `role` to `admin` in `data.json` while the server is stopped. Admin endpoints are `GET /api/admin/summary`, `PUT /api/admin/bookings/:id` with `{ "status": "confirmed" | "cancelled" | "pending_payment" }`.

## API overview
- `GET /api/hotels?city=London`
- `POST /api/register` `{name,email,password}`
- `POST /api/login` `{email,password}`
- `GET /api/me` (Bearer token)
- `POST /api/bookings` `{hotelId,checkIn,checkOut,guests}` (Bearer token)
- `GET /api/bookings` (Bearer token; admin sees all)
- `GET /api/admin/summary` (admin)
- `PUT /api/admin/bookings/:id` `{status}` (admin)

The frontend uses local browser storage for its demo bearer token. For production, move authentication to secure, HttpOnly, SameSite cookies.
