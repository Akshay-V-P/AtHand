# AtHand

> **Troubleshoot before hiring** — An on-demand local repair and diagnostic service marketplace connecting customers with verified technicians through transparent two-stage pricing, geospatial discovery, real-time order tracking, and integrated wallet/Razorpay settlements.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Two-Stage Pricing & Commission Model](#two-stage-pricing--commission-model)
- [Real-Time Event & Notification Pipeline](#real-time-event--notification-pipeline)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Running the Application](#running-the-application)
  - [Tests, Linting & Tooling](#tests-linting--tooling)
- [API Route Groups](#api-route-groups)
- [Internal Code Generator CLI](#internal-code-generator-cli)
- [Current Notes & Known Caveats](#current-notes--known-caveats)

---

## Overview

**AtHand** streamlines the end-to-end home, electronics, and equipment repair workflow across three user roles:

1. **Customers (`USER`)** discover nearby technicians on a map, post repair requests with photos and urgency levels, compare quotes, approve itemized post-diagnosis estimates before repair work starts, pay via Razorpay or an in-app wallet, and leave reviews.
2. **Service Providers (`PROVIDER`)** apply through a multi-step verification wizard, manage a service catalog, browse nearby repair requests, submit binding quotes, log diagnostics and work-proof photos, reply to reviews, and receive net earnings directly into their provider wallet.
3. **Administrators (`ADMIN`)** verify technician documents, approve/block providers and service listings, configure service categories and commission rates, manage customer accounts, and audit platform financial ledgers.

---

## Key Features

### Customer Experience
- **Authentication & Security**: Email/password registration with 6-digit OTP verification (60-second TTL stored in Redis), Google OAuth2 sign-in, password reset emails via Nodemailer, and `httpOnly` JWT cookie sessions (`accessToken` / `refreshToken`).
- **Geospatial Service Discovery**: Browse active categories and discover nearby providers and services using browser geolocation or an interactive Leaflet map picker (`2dsphere` MongoDB spatial indexing).
- **Service Requests**: Create requests specifying title, description, brand/model, urgency (`LOW`, `NORMAL`, `HIGH`, `EMERGENCY`), service mode (`ONSITE`, `WORKSHOP`, `COLLECTION_AND_RETURN`), saved address coordinates, and photos uploaded directly to AWS S3 via presigned PUT URLs.
- **Quote Comparison & Order Tracking**: Compare provider quotes, accept an offer to generate a repair order, track live order transitions (`DIAGNOSIS` → `REPAIR` → `TESTING` → `READY_FOR_DELIVERY`), and approve or reject itemized repair estimates.
- **Payments & Wallet**: Top up a dedicated customer wallet or pay orders via **Razorpay** Checkout (with HMAC-SHA256 verification and idempotent webhook handling) or directly from wallet balance; rate and review completed repairs.

### Service Provider Experience
- **Onboarding & Draft Persistence**: Multi-step technician application wizard with saved drafts, S3 document uploads (ID/licenses/certificates), and admin review status tracking (`DRAFT`, `PENDING`, `APPROVED`, `ACTIVE`, `BLOCKED`).
- **Service Catalog**: Create, edit, and toggle services with `HOURLY` or `FLAT_FEE` pricing, custom service radius, urgent/instant booking flags, and media uploads.
- **Request Inbox & Quoting**: View nearby open requests matched by location and submit or update quotes detailing labor cost, parts cost, estimated repair time, warranty inclusion, and technical notes.
- **Repair Lifecycle Management**: Submit diagnostic findings, send itemized repair estimates for customer approval, upload completion work-proof photos, reply to customer reviews, and track payouts in the Provider Wallet.

### Admin Portal
- **Isolated Admin Session**: Dedicated admin login and separate JWT cookie context (`adminAccessToken` / `adminRefreshToken`).
- **Provider & Document Verification**: Inspect submitted verification documents, approve/reject credentials, update provider statuses, and moderate or block individual provider service listings.
- **Category & Commission Governance**: Create, update, and block/unblock service categories with configurable commission percentages.
- **User Management**: Search, filter, sort, edit, and block/unblock user accounts.
- **Financial Ledger**: Inspect platform gross volume, total commission earned, and per-order parts/labor commission ledger entries at `/admin/transactions`.

---

## System Architecture

AtHand is structured as a **monorepo** containing a **React 19 TypeScript SPA** (`client/`) and an **Express 5 TypeScript API + Socket.IO server** (`server/`) organized around **Clean Architecture / DDD** modules.

```mermaid
flowchart LR
    Client["React 19 SPA<br/>(Vite, Redux Toolkit, React Query, Leaflet)"]
    API["Express 5 REST API<br/>(/api/*)"]
    WS["Socket.IO Server<br/>(Cookie JWT Auth & User Rooms)"]
    Bus["In-Process EventBus"]
    DB[("MongoDB<br/>(Mongoose + 2dsphere)")]
    Redis[("Redis<br/>(OTP, Sessions, Reset Tokens)")]
    S3["AWS S3<br/>(Presigned Upload & View URLs)"]
    RZP["Razorpay Gateway<br/>(Orders, HMAC Verify, Webhooks)"]
    SMTP["Gmail SMTP<br/>(Nodemailer)"]

    Client <-->|"HTTPS + httpOnly Cookies (Axios)"| API
    Client <-->|"WebSocket (socket.io-client)"| WS
    Client -->|"Direct Presigned PUT"| S3

    API --> Bus
    Bus --> WS
    API --> DB
    API --> Redis
    API --> S3
    API --> RZP
    API --> SMTP
```

### Backend Module Layering
Each domain module under `server/src/modules/<module>` follows a consistent 4-layer Clean Architecture layout wired manually in a `container.ts` composition root:
- **`domain/`**: Pure entities, domain enums, repository interfaces, and domain services (e.g., `CommissionCalculator`, `OrderCommissionResolver`).
- **`application/`**: Use cases (`IUsecase`), DTOs, mappers, and event listeners/ports.
- **`infrastructure/`**: Mongoose schemas/models, repository implementations (`BaseRepository`), and external service adapters (S3, Razorpay, Nodemailer, Redis).
- **`presentation/`**: Express routers, controllers, route constants, and Zod validation middleware.

---

## Two-Stage Pricing & Commission Model

AtHand enforces transparent repair pricing and automated revenue splitting:

```mermaid
flowchart TD
    A["1. Customer Posts Service Request<br/>(Category, Location, Media, Mode)"] --> B["2. Nearby Providers Submit Quotes<br/>(Initial Labor + Parts Estimate)"]
    B --> C["3. Customer Accepts Quote<br/>→ Order Created"]
    C --> D["4. Provider Performs Diagnosis<br/>& Submits Itemized Repair Estimate"]
    D --> E{"5. Customer Decision"}
    E -- "Approved" --> F["Repair & Testing<br/>+ Work-Proof Photos Uploaded"]
    E -- "Rejected" --> G["CLOSED_WITHOUT_REPAIR"]
    F --> H["6. Payment Settlement<br/>(Razorpay or Customer Wallet)"]
    H --> I["7. Ledger Entry & Wallet Credit<br/>(Platform Commission vs. Provider Net)"]
```

### Commission Rules (`CommissionCalculator`)
All monetary calculations use integer **paise** arithmetic to avoid floating-point drift:
- **Labour Commission Rate**: `100%` of the category's configured commission percentage (e.g., `12%` category rate → `12%` on labor).
- **Parts Commission Rate**: `50%` of the category's configured commission percentage (e.g., `12%` category rate → `6%` on parts).
- **Settlement**: Customer pays `partsAmount + labourAmount`; platform records `partsCommission + labourCommission` in `PlatformCommissionLedger`; provider wallet is credited with `totalAmount - totalCommission`.
- Category rate changes never mutate historical ledger records.

---

## Real-Time Event & Notification Pipeline

Domain actions publish events onto the shared `EventBus` (`server/src/shared/events/`), decoupled from Socket.IO and notification persistence:

| Event Type | Triggered By | Consumer / Delivery |
| :--- | :--- | :--- |
| `service-request:sync` | Service request created, updated, or cancelled | `RealtimeSyncListener` → Socket.IO `service-request:sync` to relevant user rooms |
| `quote:sync` | Quote submitted or updated | `RealtimeSyncListener` → Socket.IO `quote:sync` to customer/provider rooms |
| `order:sync` | Order created or status/stage updated | `RealtimeSyncListener` → Socket.IO `order:sync` to customer & provider |
| `order:status` | Order lifecycle transitions | `OrderStatusListener` → persists `Notification` in MongoDB & emits `notification:new` |
| `wallet:credited` | Wallet top-up or provider payout credit | `WalletCreditedListener` → persists `Notification` & emits `notification:new` |
| `admin:notification` | Admin-level alerts (e.g., provider onboarding) | `AdminNotificationListener` → notifies active admins via DB + `notification:new` |

Socket connections authenticate via `SocketAuthMiddleware` using `httpOnly` cookies (`accessToken` or `adminAccessToken`) and join user-scoped rooms managed by `SocketRoomManager`.

---

## Tech Stack

### Backend (`server/`)
| Category | Technology |
| :--- | :--- |
| Runtime & Language | Node.js, TypeScript `^5.8.3` (`tsx` for dev watch) |
| Web Framework | Express `^5.2.1` |
| Database & ODM | MongoDB + Mongoose `^9.7.4` (`2dsphere` geospatial indexes) |
| Cache & Sessions | Redis `^6.1.0` |
| Real-Time | Socket.IO `^4.8.4` |
| Authentication | `jsonwebtoken`, `bcrypt`, `cookie-parser`, `google-auth-library` |
| Validation | Zod `^4.4.3` |
| Payments | Razorpay `^2.9.8` (Checkout + HMAC-SHA256 webhook verification) |
| Storage | AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) |
| Email & Logging | Nodemailer `^9.0.3`, Winston `^3.19.0`, Morgan |

### Frontend (`client/`)
| Category | Technology |
| :--- | :--- |
| Framework & Build | React `^19.2.7`, TypeScript `~6.0.2`, Vite `^8.1.1` |
| Routing | React Router DOM `^7.18.1` |
| State & Data Fetching | Redux Toolkit `^2.12.0`, TanStack React Query `^5.107.1`, Axios `^1.18.1` |
| Real-Time Client | `socket.io-client` `^4.8.4` |
| Forms & Validation | React Hook Form `^7.82.0`, `@hookform/resolvers`, Zod `^4.4.3` |
| Maps & Geolocation | Leaflet `^1.9.4`, `react-leaflet` `^5.0.0`, Browser Geolocation API |
| Styling & UI | Tailwind CSS `^4.3.3` (`@tailwindcss/vite`), `lucide-react`, `react-hot-toast` |
| Auth Integration | `@react-oauth/google` `^0.13.5` |

---

## Project Structure

```text
athand/
├── client/                                 # React 19 + Vite + TypeScript SPA
│   ├── public/
│   ├── src/
│   │   ├── app/                            # App root & main entry
│   │   ├── features/                       # Feature-sliced UI modules
│   │   │   ├── admin/                      # Admin dashboard, provider/user/category/transactions
│   │   │   ├── auth/                       # Login, signup, OTP, reset password, route guards
│   │   │   ├── categories/                 # Service browsing & public provider profiles
│   │   │   ├── customer/                   # Home, account profile, addresses, customer wallet
│   │   │   ├── notification/               # Notification bell, list, socket updates
│   │   │   ├── orders/                     # Order timeline, estimate approval, reviews
│   │   │   ├── payment/                    # Razorpay & wallet checkout hooks/UI
│   │   │   ├── provider/                   # Onboarding wizard + provider dashboard
│   │   │   ├── service-requests/           # Request wizard, list, detail & quote acceptance
│   │   │   └── wallet/                     # Wallet balance, top-up modal, transaction history
│   │   ├── hooks/                          # Store & geolocation hooks
│   │   ├── lib/                            # React Query client
│   │   ├── routes/                         # Top-level route composition
│   │   ├── services/                       # Axios instance & S3 image upload helper
│   │   ├── shared/                         # Reusable UI, Leaflet LocationPicker/Map, socket hook
│   │   └── store/                          # Redux Toolkit store
│   ├── .env.example
│   └── package.json
│
└── server/                                 # Express 5 + TypeScript Clean Architecture API
    ├── cli/                                # Internal Clean Architecture module/resource scaffolder
    ├── src/
    │   ├── config/                         # env, MongoDB, Redis, S3, Winston logger
    │   ├── modules/
    │   │   ├── address/                    # Saved customer addresses with coordinates
    │   │   ├── admin-category-management/  # Admin category CRUD & commission config
    │   │   ├── admin-provider-management/  # Provider & document verification, service moderation
    │   │   ├── admin-user-management/      # Admin user listing, editing, blocking
    │   │   ├── auth/                       # Signup, OTP, JWT cookies, Google OAuth, profile
    │   │   ├── category/                   # Public active category dropdowns
    │   │   ├── notification/               # Event listeners, Socket publisher, notification CRUD
    │   │   ├── order/                      # Quote acceptance, diagnosis, estimates, proof, reviews
    │   │   ├── payment/                    # Razorpay checkout, webhooks, refunds, commission ledger
    │   │   ├── provider/                   # Public profiles & provider dashboard stats
    │   │   ├── provider-service/           # Provider service catalog & nearby spatial search
    │   │   ├── providerApplication/        # Multi-step onboarding drafts & S3 document uploads
    │   │   ├── quote/                      # Provider quote submission & editing
    │   │   ├── service-request/            # Customer repair requests & nearby spatial inbox
    │   │   └── wallet/                     # Customer & Provider wallets and transaction ledgers
    │   ├── shared/
    │   │   ├── enums/                      # HttpStatus, ServiceMode
    │   │   ├── errors/                     # AppError hierarchy
    │   │   ├── events/                     # In-process EventBus & typed event payloads
    │   │   ├── infrastructure/             # BaseRepository, S3 service, Socket.IO server, migrations
    │   │   ├── middleware/                 # ErrorMiddleware, RequestLogger, ValidationMiddleware
    │   │   └── presentation/               # ResponseHandler & shared S3 presigned image route
    │   ├── app.ts                          # Express app & route mounting
    │   └── server.ts                       # HTTP server, DB/Redis connect, Socket.IO & EventBus init
    ├── .env.example
    └── package.json
```

---

## Getting Started

### Prerequisites
- **Node.js** (v20+ recommended) and **npm**
- **MongoDB** (local instance or MongoDB Atlas, supporting `2dsphere` geospatial indexes)
- **Redis** (local instance or cloud Redis for OTPs, refresh sessions, and reset tokens)
- **AWS S3 Bucket** with CORS configured for browser presigned `PUT` uploads
- **Google OAuth 2.0 Client ID** (for Google Sign-In)
- **Razorpay Account** (Test/Live Key ID, Key Secret, and Webhook Secret)
- **Gmail SMTP Credentials** (or app password) for OTP and password reset emails

### Installation

```bash
# Clone the repository
git clone https://github.com/Akshay-V-P/AtHand.git
cd AtHand

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### Environment Variables

Create `.env` files in both `server/` and `client/` using the provided `.env.example` templates.

#### Server (`server/.env`)

```bash
cp server/.env.example server/.env
```

| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | HTTP/Socket.IO server port | `5000` |
| `NODE_ENV` | Runtime environment (`development` / `production`) | `development` |
| `CLIENT_ORIGIN` | Allowed CORS origin for Express & Socket.IO | `http://localhost:5173` |
| `MONGO_URL` | MongoDB connection string | `mongodb://localhost:27017/athand` |
| `REDIS_URL` | Redis connection URL | `redis://localhost:6379` |
| `HASH_SALT` | Bcrypt salt rounds | `10` |
| `JWT_ACCESS_SECRET` | Secret for signing access JWTs | `...` |
| `JWT_ACCESS_EXPIRES` | Access token TTL | `15m` |
| `JWT_REFRESH_SECRET` | Secret for signing refresh JWTs | `...` |
| `JWT_REFRESH_EXPIRES` | Refresh token TTL | `7d` |
| `JWT_REGISTRATION_SECRET` | Secret for short-lived OTP registration tokens | `...` |
| `JWT_REGISTRATION_EXPIRES` | Registration token TTL | `15m` |
| `AWS_REGION` | AWS region for S3 bucket | `ap-south-1` |
| `AWS_BUCKET_NAME` | S3 bucket name for media & documents | `...` |
| `AWS_ACCESS_KEY` | IAM access key ID | `...` |
| `AWS_SECRET_ACCESS_KEY` | IAM secret access key | `...` |
| `EMAIL_USER` | Gmail sender address for Nodemailer | `...` |
| `EMAIL_PASS` | Gmail app password | `...` |
| `RESET_LINK` | Frontend password reset base URL | `http://localhost:5173/reset-password?token=` |
| `GOOGLE_CLIENT_ID` | Google OAuth2 Client ID | `...` |
| `RAZORPAY_KEY_ID` | Razorpay API Key ID | `...` |
| `RAZORPAY_KEY_SECRET` | Razorpay API Key Secret | `...` |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook HMAC secret | `...` |

#### Client (`client/.env`)

```bash
cp client/.env.example client/.env
```

| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_URL` | Backend server origin (see note below) | `http://localhost:5000` |
| `VITE_GOOGLE_CLIENT_ID` | Google Identity Services Client ID | `...` |
| `VITE_RAZORPAY_KEY_ID` | Razorpay Public Key ID | `...` |

> **Setup Note on `VITE_API_URL`**: `client/src/services/axios.ts` appends `/api` (`baseURL: "${import.meta.env.VITE_API_URL}/api"`), while `client/src/shared/services/socket/socket.ts` connects directly to `import.meta.env.VITE_API_URL`. Set `VITE_API_URL=http://localhost:5000` (without a trailing `/api`) so both REST requests and Socket.IO resolve properly.

### Running the Application

Start MongoDB and Redis, then run the backend and frontend in separate terminals:

```bash
# Terminal 1 — Backend API & Socket.IO server (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend Vite dev server (http://localhost:5173)
cd client
npm run dev
```

#### Production Build

```bash
# Build server TypeScript -> server/dist
cd server && npm run build && npm start

# Build client -> client/dist
cd client && npm run build
```

### Tests, Linting & Tooling

```bash
# Run server payment & commission unit test suites (Node native test runner via tsx)
cd server
npx tsx --test src/modules/payment/payment.test.ts src/modules/payment/financial.test.ts

# Run client ESLint checks
cd client
npm run lint
```

#### Wallet Schema Migration (Existing Databases)
If upgrading an existing database where wallets previously had a single-field unique `userId_1` index or lacked the `type` (`CUSTOMER` / `PROVIDER`) field, run the migration script:

```bash
cd server
npx tsx src/shared/infrastructure/database/migrations/migrateWallets.ts
```

---

## API Route Groups

All routes are mounted in `server/src/app.ts`:

| Base Path | Module | Responsibilities |
| :--- | :--- | :--- |
| `/api/auth` | `auth` | Signup, OTP verify/resend/status, login, logout, token refresh (`refresh` / `admin-refresh`), Google OAuth, password reset, profile updates & S3 avatar URLs |
| `/api/address` | `address` | Customer address CRUD with GeoJSON coordinates |
| `/api/category` | `category` | Public active service categories |
| `/api/provider-application` | `providerApplication` | Provider onboarding drafts, S3 document upload URLs, document submission, application updates |
| `/api/provider` | `provider` | Public nearby provider search, provider profiles, authenticated provider dashboard metrics |
| `/api/provider-service` | `provider-service` | Nearby public service discovery and provider service catalog CRUD |
| `/api/service-requests` | `service-request` | Customer service request CRUD, cancellation, and provider geospatial nearby inbox (`/nearby`) |
| `/api/quote` | `quote` | Provider quote creation, editing, and retrieval by request or provider |
| `/api/order` | `order` | Quote acceptance, order queries, diagnosis, repair estimates & decisions, completion proof, order payment, reviews & replies |
| `/api/payment` | `payment` | Razorpay payment initiation, signature verification, wallet payments, failure reporting, refunds, webhooks, and admin financial summary/ledger |
| `/api/wallet` | `wallet` | Customer & provider wallet balances, transaction histories, and wallet admin controls |
| `/api/notifications` | `notification` | Notification listing, mark read / read-all, deletion |
| `/api/image` | `shared/presentation` | Shared AWS S3 presigned URL generation |
| `/api/admin` | `admin-*` | Admin provider/document verification, provider service moderation, category CRUD & blocking, user management |

---

## Internal Code Generator CLI

The `server/` workspace includes a custom Clean Architecture scaffolding CLI (`server/cli/index.mjs`) to generate boilerplate following the repository's module structure:

```bash
cd server

# Generate a full Clean Architecture module (domain, application, infrastructure, presentation, container)
npm run generate -- resource <name>

# Generate individual artifacts
npm run g -- module <name>
npm run g -- controller <module> [name]
npm run g -- usecase <module> <name>
npm run g -- dto <module> <name>
npm run g -- entity <module> [name]
npm run g -- repository <module> [name]
```

---

## Current Notes & Known Caveats

- **Admin Dashboard Overview (`/admin/dashboard`)**: `client/src/features/admin/pages/Dashboard.tsx` currently renders static placeholder charts and summary cards, whereas **Admin Transactions (`/admin/transactions`)** is connected to live `/api/payment/admin/finances/*` endpoints.
- **Route Auth Guard Coverage**: Some backend route groups (`quote`, `provider-service` write routes, `provider-application`, `/api/image/presigned-url`, and `/api/admin/*` management routes) do not currently attach `AuthMiddleware` / role-checking middleware at the router level—verify route protection before deploying to production.
- **Automated Test Coverage**: Unit tests currently cover the `payment` and commission calculation modules (`22` tests passing via `node:test` + `tsx`); other backend modules and frontend components do not yet have automated test suites.


review 