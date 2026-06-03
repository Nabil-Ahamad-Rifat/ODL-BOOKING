# ODL-BOOKING API Documentation

## Overview
This project is a multi-tenant resource booking backend built with TypeScript, Express, MongoDB, and Mongoose. It supports:
- tenant organizations with timezone-aware booking policies
- admin and employee users within each tenant
- resource management
- booking creation and cancellation with conflict prevention
- availability search filtered by organization policy and existing bookings
- JWT authentication and role-based authorization

## Architecture

### Core layers
- `src/app.ts` - Express application setup
- `src/server.ts` - bootstrap, database connection, and graceful shutdown
- `src/routes/index.ts` - API router aggregation under `/api/v1`
- `src/shared` - reusable middleware, error handling, validation, utils, and types
- `src/modules` - feature areas for auth, organizations, users, resources, bookings, availability

### Request flow
1. Incoming request passes through security middleware:
   - `helmet()`
   - `cors()`
   - `express.json()` / `express.urlencoded()`
   - `pino-http`
   - rate limiting
2. Route handlers execute after validation and authentication.
3. Errors propagate to centralized `errorHandler` middleware.
4. Success responses are returned with a consistent envelope: `{ success: true, data }`.

## Environment requirements

The app requires:
- Node.js 20+
- MongoDB configured as a replica set member (single-node replica set is supported)
- `.env` values matching `.env.example`

### Important MongoDB note
Transactions are used in both registration and booking flows. Therefore the database must be reachable as a replica set member or mongos.
The bundled `docker-compose.yml` already starts MongoDB with `--replSet rs0`.
The recommended connection string is:

```text
mongodb://127.0.0.1:27017/booking?directConnection=true
```

## Authentication

### JWT payload
The signed JWT contains:
- `userId`
- `organizationId`
- `role`

### Protected middleware
- `src/shared/middleware/auth.ts` verifies the bearer token
- `src/shared/middleware/authorize.ts` enforces role-based access

## API Endpoints

### Health
- `GET /api/v1/health`
- Response:
  - `200` with `{ success: true, data: { status: 'ok' } }`

### Auth
- `POST /api/v1/auth/register`
  - Request body:
    - `organization.name` (string)
    - `organization.timezone` (IANA timezone)
    - optional `organization.bookingPolicy`
    - `admin.email` (valid email)
    - `admin.password` (min 8 chars)
    - `admin.role` must be `ORG_ADMIN`
  - Creates an organization and admin user in one transaction.

- `POST /api/v1/auth/login`
  - Request body:
    - `organizationName`
    - `email`
    - `password`
  - Returns:
    - `token`
    - `user` metadata

### Organization
- `GET /api/v1/organizations/me`
  - Auth required
  - Returns current organization details

- `PATCH /api/v1/organizations/me`
  - Auth required
  - Role required: `ORG_ADMIN`
  - Request body may include:
    - `name`
    - `timezone`
    - `isActive`
    - `bookingPolicy`

### Users
- `GET /api/v1/users`
  - Auth required
  - Role required: `ORG_ADMIN`
  - Optional query: `activeOnly=false`
  - Returns active users by default

- `POST /api/v1/users`
  - Auth required
  - Role required: `ORG_ADMIN`
  - Request body:
    - `email`
    - `password`
    - `role`

### Resources
- `GET /api/v1/resources`
  - Auth required
  - Returns resources belonging to the current organization

- `POST /api/v1/resources`
  - Auth required
  - Role required: `ORG_ADMIN`
  - Request body:
    - `name`
    - optional `description`
    - `capacity`

### Bookings
- `GET /api/v1/bookings`
  - Auth required
  - Optional query: `resourceId`
  - Admins see all bookings for the organization
  - Employees see only their own bookings

- `POST /api/v1/bookings`
  - Auth required
  - Request body:
    - `resourceId`
    - `title`
    - `start` (ISO datetime)
    - `end` (ISO datetime)
  - Booking rules:
    - must use organization timezone
    - must fall on same local day
    - must be within working hours
    - must follow working days
    - duration must fit min/max limits
    - start/end must align to slot interval
    - cannot exceed max advance days
    - conflicts are prevented by transaction-based checks

- `DELETE /api/v1/bookings/:bookingId`
  - Auth required
  - Cancels the booking
  - Allowed for booking owner or `ORG_ADMIN`

### Availability
- `GET /api/v1/availability`
  - Auth required
  - Query parameters:
    - `resourceId`
    - `start`
    - `end`
    - `durationMinutes` (default 30)
  - Returns available UTC slots and formatted local start/end

## Database architecture

This backend uses MongoDB collections with Mongoose models and explicit schema constraints.

### Collections and relationships
- `organizations`
  - tenant-level settings, timezone, and booking policy
  - referenced by users, resources, bookings, and slot locks
- `users`
  - organization-scoped identities with email and role
  - `organizationId` is a foreign key to `organizations._id`
- `resources`
  - organization-scoped bookable assets
  - `organizationId` is a foreign key to `organizations._id`
- `bookings`
  - reservations for a resource by a user
  - `organizationId`, `resourceId`, and `userId` enforce multi-tenant isolation
- `slotlocks`
  - transient interval locks created during booking transactions
  - used to prevent concurrent booking conflicts on the same resource

### Data integrity and indexes
- `organizations.name` is unique
- `users` has a unique composite index on `(organizationId, email)`
- `resources` has a unique composite index on `(organizationId, name)`
- `bookings` has a compound index for conflict queries on `(organizationId, resourceId, startUtc, endUtc)`
- `slotlocks` has a unique index on `(resourceId, intervalStartUtc)` to avoid duplicate slot inserts

### Transaction usage
- Registration uses a MongoDB transaction to create both the organization and initial admin user atomically.
- Booking creation uses a transaction to:
  1. check for overlapping `ACTIVE` bookings
  2. insert `slotlocks` for each interval in the new booking
  3. create the `booking`
- Cancellation uses a transaction to mark the booking `CANCELLED` and delete related `slotlocks`.

### Multi-tenant isolation
- Every request is scoped by `organizationId` from the JWT.
- Resources, bookings, and slot locks are always queried with the current organization ID.

### Organization schema
Fields:
- `name`
- `timezone`
- `isActive`
- `bookingPolicy`
  - `workingHours.start`
  - `workingHours.end`
  - `workingDays`
  - `slotIntervalMinutes`
  - `minBookingMinutes`
  - `maxBookingMinutes`
  - `maxAdvanceDays`
- `createdAt`, `updatedAt`

### User
Fields:
- `organizationId`
- `email`
- `passwordHash`
- `role` (`ORG_ADMIN` | `EMPLOYEE`)
- `isActive`
- `createdAt`, `updatedAt`
Unique index on `(organizationId, email)`.

### Resource
Fields:
- `organizationId`
- `name`
- `description`
- `capacity`
- `isActive`
- `createdAt`, `updatedAt`
Unique index on `(organizationId, name)`.

### Booking
Fields:
- `organizationId`
- `resourceId`
- `userId`
- `title`
- `startUtc`
- `endUtc`
- `status` (`ACTIVE` | `CANCELLED`)
- `createdAt`, `updatedAt`
Index on `(organizationId, resourceId, startUtc, endUtc)`.

### SlotLock
Fields:
- `organizationId`
- `resourceId`
- `intervalStartUtc`
- `intervalEndUtc`
- `createdAt`, `updatedAt`
Unique index on `(resourceId, intervalStartUtc)`.

## System behavior summary

- Every request is validated using Zod schemas.
- Authenticated requests require a valid bearer token.
- Role-based guards prevent unauthorized admin actions.
- Booking creation is protected by timezone-aware policy checks and transactions.
- Availability computation returns safe candidate slots aligned to the organization policy.

## Current known gap

- The app uses MongoDB transactions, so a replica-set-capable MongoDB instance is required.
- The most likely failure mode is `MongoServerError: Transaction numbers are only allowed on a replica set member or mongos`.

## Recommended next steps

1. Ensure `.env` is created from `.env.example`.
2. Start MongoDB via `docker compose up -d`.
3. Confirm `MONGODB_URI` uses `?directConnection=true` if connecting to the single-node Docker instance.
4. Add integration tests for auth, booking, and availability flows.
5. Add admin resource/user update/delete APIs if needed.
