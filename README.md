# Appointment Booking — Shopify App (MVP)

Appointment booking for **salons, clinics and service businesses** on Shopify.
Merchants define services (name, duration, price), customers book a time slot
from the storefront, and the merchant manages bookings in the embedded admin.

Built by Ali Haider (Digitrix) from Shopify's official Remix app template.

## Features (MVP)

- **Services CRUD** — embedded admin page (`/app/services`): create, update
  (action supports an existing `id`), activate/deactivate and delete
  services. Stored per-shop in Prisma/SQLite (`Service` model).
- **Bookings admin** — `/app/bookings`: list the latest 200 bookings with
  service, customer, email/phone and start time; confirm / cancel actions.
- **Storefront booking API** — `app/routes/api.book.tsx`:
  - `GET` returns the shop's active services.
  - `POST { serviceId, name, email, phone?, startsAt, shop? }` validates the
    service, email and a future start time, checks for an **overlapping
    confirmed booking** for the same service, and creates a `Booking`
    (status `CONFIRMED`). Returns `409` on a slot conflict.
- **Theme app extension** — `extensions/booking-button/`: a "Book
  Appointment" app block merchants add in the theme editor. Settings:
  Service ID (copied from the Services page), button label, open-in-new-tab,
  and an optional merchant-editable note under the button (default
  "No payment needed to book", with a show/hide toggle) so merchants can
  reassure customers or state their own booking policy. The button links
  to the app-proxy booking path `/apps/book`.
- **Scopes** — `read_products,write_products,read_orders,write_metafields`
  (see `shopify.app.toml`).

## App proxy setup

`shopify.app.toml` already declares:

```toml
[app_proxy]
url = "/api/book"
subpath = "book"
prefix = "apps"
```

So storefront requests to `https://<shop>/apps/book` are proxied to this
app's `/api/book` route. The route also accepts an explicit `?shop=` /
body `shop` field for direct testing.

Example:

```bash
curl "https://<your-app-host>/api/book?shop=example.myshopify.com"
curl -X POST "https://<your-app-host>/api/book?shop=example.myshopify.com" \
  -H "Content-Type: application/json" \
  -d '{"serviceId":"<id>","name":"Fatima","email":"f@example.com","startsAt":"2026-12-01T10:00:00.000Z"}'
```

> MVP security note: before App Store launch, add app-proxy signature
> validation, rate limiting, a customer-facing booking form page at the
> proxy path, email/SMS confirmations, and timezone-aware availability
> hours. Direct (non-proxied) calls are currently unauthenticated.

## Setup (local development)

You need a **free Shopify Partner account** (partners.shopify.com) and a
development store — no paid plan is required for development.

> Note: `/opt/hatch/bin/shopify` on the build machine is Shopify's merchant
> MCP connector, **not** the app development CLI. Use the real CLI via npx:

```bash
npm install
npx @shopify/cli@latest app dev
npm run setup   # prisma generate + migrate deploy
```

`app dev` will prompt you to log in to your Partner account, pick/create
the app, and set `SHOPIFY_API_KEY` / `SHOPIFY_API_SECRET` / `SHOPIFY_APP_URL`
/ `SCOPES` in `.env` (never commit `.env`).

Then in Shopify admin: **Apps → Appointment Booking → Services** to create
services, and **Online Store → Themes → Customize** to add the
"Book Appointment" block with a Service ID.

## App Store next steps

1. Add app-proxy signature validation + rate limiting; booking form UI.
2. Add availability hours, buffers, reminders (email/WhatsApp), calendar sync.
3. GDPR compliance webhooks (`customers/data_request`, `customers/redact`,
   `shop/redact`) — stubs are commented in `shopify.app.toml`.
4. Host the app on a public HTTPS host, set the production app URL, run
   `npx @shopify/cli@latest app deploy`.
5. Create the Partner Dashboard listing (icon, screenshots, description,
   privacy policy URL) and submit for Shopify review. Listing is free;
   Shopify takes a revenue share only on paid app revenue.

## Tech

Remix + Vite, Polaris, App Bridge, Prisma (SQLite for MVP — switch the
datasource to Postgres for production), Shopify theme app extension (Liquid).

---

## Built by Ali Haider

Senior Full Stack Developer & WordPress expert from Karachi — founder of [Digitrix](https://digitrix.net) and [ToolsVato](https://toolsvato.com). 48+ live projects (24 WordPress/Shopify + 24 JavaScript/MERN), 7 free Shopify apps.

Hire me / see the full portfolio: [alihaiderdev.netlify.app](https://alihaiderdev.netlify.app/?utm_source=github&utm_medium=referral)
