# ODL-BOOKING 📅
### Enterprise Multi-Tenant Resource Booking & Availability System

A production-grade, highly scalable backend engine built with **TypeScript**, **Node.js 20**, **Express**, and **MongoDB**. ODL-Booking enables multi-tenant organizations to manage shared resources (rooms, desks, devices) and employees to book timezone-aligned slots with **guaranteed race-proof conflict prevention**.

---

## 1. System Architecture

The project adheres to a strict unidirectional **Layered Architecture**. Each layer has a single responsibility, minimizing coupling and maximizing testability:

```mermaid
graph TD
    Client[HTTP Client] -->|Express Request| Routes[Routing Layer]
    Routes -->|Middleware| Validation[Zod Validation]
    Validation -->|Middleware| AuthGuard[Auth & Role Guard]
    AuthGuard -->|Req with req.auth| Controller[Controllers]
    Controller -->|Domain Parameters| Service[Services]
    Service -->|Transaction Context| DB[(MongoDB)]
    Service -->|Pure Calculations| Engine[Availability Engine]
```

### Core Architecture Rules
* **Unidirectional Flow**: `Routes` ➔ `Middleware` ➔ `Controllers` ➔ `Services` ➔ `Models / Pure Engines`.
* **Zero HTTP Leakage**: Services and models have no knowledge of Express `req` or `res` objects. They receive raw typed inputs and return plain objects.
* **Pure Core Logic**: The [`Availability Engine`](file:///e:/Office/bookingManagement/src/modules/availability/availability.engine.ts) is a pure, side-effect-free function with zero database or network I/O. This makes it 100% unit-testable.
* **Fail-Fast Configuration**: Global configuration is validated at process startup using Zod schemas. If any environment variable is missing or malformed, the process exits immediately with a readable report.

---

## 2. Directory & File Architecture

```
bookingManagement/
├── .env                          # Local environment secrets (gitignored)
├── .env.example                  # Environment template and defaults
├── .eslintrc.cjs                 # Strict TypeScript linting rules
├── .prettierrc                   # Code formatting rules
├── tsconfig.json                 # Strict compiler options
├── jest.config.ts                # Test runner configurations
├── package.json                  # Dependencies and run scripts
├── docker-compose.yml            # Local MongoDB Replica Set environment
├── API_DOCUMENTATION.md          # Comprehensive REST API endpoint reference
└── src/
    ├── server.ts                 # App entrypoint (DNS bypass, DB connection, HTTP Server bootstrap)
    ├── app.ts                    # Express app instantiation and middleware pipeline mounting
    ├── config/
    │   ├── env.ts                # Zod-validated configuration schema
    │   └── db.ts                 # Database connection manager and lifecycle hooks
    ├── routes/
    │   └── index.ts              # API router aggregation (mounted under /api/v1)
    ├── shared/
    │   ├── constants/            # Global enums and shared roles
    │   ├── errors/               # Centralized operational error system (AppError)
    │   ├── middleware/           # Central middleware (Auth, Authorize, Zod Validator, Central Error Handler)
    │   ├── utils/                # General-purpose helpers (Time math, JWT, Hashing)
    │   ├── validation/           # Reusable Zod validation primitives (ObjectIds, DateTime)
    │   └── types/                # Ambient and helper type definitions
    └── modules/                  # Modular domain-driven features
        ├── auth/                 # Multi-tenant registration and JWT login
        ├── organization/         # Tenant settings and booking policies
        ├── user/                 # User model and management
        ├── resource/             # Bookable assets (rooms, desks, equipment)
        ├── booking/              # Reservation logic and transactional race-condition control
        └── availability/         # Timezone-aware slot generation
```

---

## 3. Database Design

### Database Model & Relationship Diagram

```mermaid
erDiagram
    ORGANIZATION ||--o{ USER : contains
    ORGANIZATION ||--o{ RESOURCE : owns
    ORGANIZATION ||--o{ BOOKING : manages
    ORGANIZATION ||--o{ SLOT_LOCK : registers
    RESOURCE ||--o{ BOOKING : reserved_for
    RESOURCE ||--o{ SLOT_LOCK : locked_for
    USER ||--o{ BOOKING : created_by

    ORGANIZATION {
        ObjectId id PK
        String name "Unique"
        String timezone "IANA Timezone"
        Boolean isActive
        Object bookingPolicy
    }

    USER {
        ObjectId id PK
        ObjectId organizationId FK
        String email "Unique per organization"
        String passwordHash
        String role "ORG_ADMIN | EMPLOYEE"
        Boolean isActive
    }

    RESOURCE {
        ObjectId id PK
        ObjectId organizationId FK
        String name "Unique per organization"
        String description
        Number capacity
        Boolean isActive
    }

    BOOKING {
        ObjectId id PK
        ObjectId organizationId FK
        ObjectId resourceId FK
        ObjectId userId FK
        String title
        Date startUtc
        Date endUtc
        String status "ACTIVE | CANCELLED"
    }

    SLOT_LOCK {
        ObjectId id PK
        ObjectId organizationId FK
        ObjectId resourceId FK
        ObjectId bookingId FK
        Date intervalStartUtc "Unique index with resourceId"
        Date intervalEndUtc
    }
```

### Schema Definitions & Indexing Strategy

To guarantee rapid queries and absolute multi-tenant boundary isolation, the indexing strategy is optimized for tenant-scoped operations:

#### 1. `organizations` (Tenants)
Stores global tenant properties, working schedules, and booking constraints.
* **Indexes**: 
  * `{ name: 1 }` (Unique): Enforces unique tenant names.

#### 2. `users`
Accounts scoped strictly to their respective tenant.
* **Indexes**: 
  * `{ organizationId: 1, email: 1 }` (Unique): Ensures email uniqueness *per organization*. This supports authenticating same-email users across different tenants.

#### 3. `resources`
Physical or virtual assets owned by an organization.
* **Indexes**:
  * `{ organizationId: 1, name: 1 }` (Unique): Prevents duplicate resource names inside the same organization.

#### 4. `bookings`
Contains reserved slot durations.
* **Indexes**:
  * `{ organizationId: 1, resourceId: 1, status: 1, startUtc: 1 }`: Optimized for checking existing booking conflicts and listing booking histories quickly.
  * `{ organizationId: 1, userId: 1, startUtc: -1 }`: Optimizes retrieving "my bookings" lists.

#### 5. `slotlocks` (Concurrency Backstop)
A high-throughput helper collection that acts as a physical write-lock on specific time increments.
* **Indexes**:
  * `{ resourceId: 1, intervalStartUtc: 1 }` (Unique): **The Core Database Lock**. Prevents concurrent transactions from acquiring overlaps on the same slot interval.

---

## 4. Timezone & Availability Engine

### Timezone Safety (via Luxon)
1. **Unified Storage**: All date-times are stored in MongoDB as UTC instants (`Date`).
2. **Contextual Math**: Calculations are performed in the organization's target timezone using [Luxon](https://moment.github.io/luxon/). Wall-clock boundaries (e.g. `09:00` - `17:00` working hours) are dynamic and evaluated on-the-fly relative to the tenant's timezone.
3. **DST Boundaries**: Time arithmetic handles Daylight Saving Time (DST) offsets cleanly without manual offset calculations by utilizing Luxon's `DateTime.plus({ days: 1 })` and `.startOf('day')` within the local zone.

### Availability Calculation Algorithm
The `computeAvailability` engine determines bookable slots by doing the following in-memory:
1. **Initialize Grid**: Generates a timeline of candidate slots beginning from the search start, stepping by the tenant's configured `slotIntervalMinutes` (e.g., 30m steps).
2. **Filter Working Window**: Evaluates each candidate slot to verify it sits entirely within the organization's `workingHours` and falls on a registered `workingDays` index (1-7, Mon-Sun).
3. **Exclusion Check**: Combines and merges active booking windows with resource buffers. Any candidate slot overlapping a merged "busy" window is discarded.
4. **Advance Limits**: Discards slots that fall in the past or stretch beyond the organization's maximum advance booking days limit (`maxAdvanceDays`).

---

## 5. Booking Conflict Prevention (Defense in Depth)

Multi-document concurrency control is handled using a dual-layer security approach:

### Layer 1: Optimistic Read Check (Logical)
During a booking request, a MongoDB read transaction scans the `bookings` collection for overlapping `ACTIVE` reservations:
$$\text{Existing.startUtc} < \text{Requested.endUtc} \quad \text{AND} \quad \text{Existing.endUtc} > \text{Requested.startUtc}$$
If any overlaps are found, the transaction aborts and throws a `409 Conflict`.

### Layer 2: Pessimistic Lock Write (Physical)
To prevent race conditions where two concurrent threads check-then-write at the exact same millisecond:
1. The transaction breaks the requested booking down into discrete intervals matching the organization's `slotIntervalMinutes`.
2. It attempts to insert a record into the `slotlocks` collection for every interval.
3. Because `{ resourceId: 1, intervalStartUtc: 1 }` is a **unique index**, if two threads try to lock the same interval, MongoDB will throw a write conflict (`E11000` duplicate key).
4. The database automatically aborts the losing transaction, guaranteeing that **exactly one** booking can win.

```mermaid
sequenceDiagram
    autonumber
    actor Alice as Thread A (Booking)
    actor Bob as Thread B (Booking)
    participant DB as MongoDB Transaction Session

    Alice->>DB: Start Transaction
    Bob->>DB: Start Transaction
    Alice->>DB: Check Overlaps (0 found)
    Bob->>DB: Check Overlaps (0 found)
    Alice->>DB: Write SlotLock (Resource 1, 09:00)
    Note over Alice, DB: Success
    Bob->>DB: Write SlotLock (Resource 1, 09:00)
    Note over Bob, DB: Fails: E11000 Duplicate Key
    Bob->>DB: Abort Transaction (Rollback)
    Alice->>DB: Insert Booking (Confirmed)
    Alice->>DB: Commit Transaction
```

---

## 6. DNS Bypass Utility

> [!NOTE]
> Some local internet providers/routers fail to resolve MongoDB Atlas SRV records (`_mongodb._tcp.*`), raising `querySrv ECONNREFUSED` or standard host lookup timeouts.

To address this, we have integrated a DNS fallback hook at the top of [`src/server.ts`](file:///e:/Office/bookingManagement/src/server.ts). When starting in a local development environment, the application bypasses the default OS resolver and binds Node's internal network resolver to Google and Cloudflare public DNS servers:

```typescript
import dns from 'dns';

if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
}
```
This guarantees zero connectivity issues during local development without requiring manual OS configurations.

---

## 7. Prerequisites & Quick Start

### Prerequisites
* **Node.js** v20+ (LTS recommended)
* **Docker & Docker Compose** (for running the local MongoDB replica set)

### Installation
1. **Clone and install dependencies**:
   ```bash
   npm install
   ```
2. **Launch the database replica set**:
   The booking logic uses transactions, which require MongoDB to run in a Replica Set. Launch the pre-configured single-node replica set container:
   ```bash
   docker compose up -d
   ```
3. **Configure Environment variables**:
   ```bash
   cp .env.example .env
   ```
   *(The default `.env.example` is fully set up for the local Docker Compose replica set out-of-the-box)*.

4. **Run the developer hot-reload server**:
   ```bash
   npm run dev
   ```
   The server will start listening at `http://localhost:4000`.

---

## 8. Verification & Testing

### Running Tests
* **Run entire test suite**:
  ```bash
  npm test
  ```
* **Run unit tests only**:
  ```bash
  npm run test:unit
  ```
* **Run manual integration flow check**:
  Verify the live HTTP endpoints, JWT route protection, and database writes by running the integrated scenario test:
  ```bash
  node tests/integration/api-check.js
  ```

---

## 9. Environment Configuration

All runtime configuration is managed via environment variables and validated at startup using **Zod schemas**. This ensures fail-fast configuration errors without surprises at runtime.

### Required Variables

| Variable | Type | Default | Description |
|---|---|---|---|
| `NODE_ENV` | `development \| test \| production` | `development` | Execution environment |
| `PORT` | `number` | `4000` | HTTP server port |
| `MONGODB_URI` | `string` | — | MongoDB connection string (Atlas or local replica set) |
| `JWT_SECRET` | `string` | — | JWT signing secret (**minimum 16 characters**) |
| `JWT_EXPIRES_IN` | `string` | `1d` | Token expiration (e.g., `7d`, `24h`, `1d`) |
| `BCRYPT_ROUNDS` | `number` | `10` | Password hashing cost factor (4-15) |
| `LOG_LEVEL` | `fatal \| error \| warn \| info \| debug \| trace` | `info` | Pino logger verbosity |
| `RATE_LIMIT_WINDOW_MS` | `number` | `60000` | Rate limiter time window (milliseconds) |
| `RATE_LIMIT_MAX` | `number` | `100` | Max requests per window |

### MongoDB Connection URIs

#### Local Development (Docker Replica Set)
```env
MONGODB_URI=mongodb://127.0.0.1:27017/booking?directConnection=true
```

#### MongoDB Atlas (SRV)
```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/booking?retryWrites=true&w=majority
```

> **DNS Timeout Fix**: If you encounter `querySrv ECONNREFUSED` on Windows, add these parameters:
> ```env
> MONGODB_URI=mongodb+srv://...?retryWrites=true&w=majority&serverSelectionTimeoutMS=30000
> ```

---

## 10. API Overview

### Base URL
```
http://localhost:4000/api/v1
```

### Authentication
All protected endpoints require a **Bearer JWT token** in the `Authorization` header:
```
Authorization: Bearer <token>
```

### Core Endpoints

#### **Authentication**
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Register new organization with admin user |
| `POST` | `/auth/login` | Login and receive JWT token |

#### **Resources**
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/resources` | List organization's resources |
| `POST` | `/resources` | Create new resource |
| `GET` | `/resources/:id` | Get resource details |
| `PUT` | `/resources/:id` | Update resource (admin only) |
| `DELETE` | `/resources/:id` | Delete resource (admin only) |

#### **Bookings**
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/bookings` | List user's bookings |
| `POST` | `/bookings` | Create new booking |
| `DELETE` | `/bookings/:id` | Cancel booking |

#### **Availability**
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/availability/:resourceId` | Get available slots for a resource |

For complete request/response examples, see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md).

---

## 11. Build & Deployment

### Development
```bash
npm run dev
```
Runs with **hot-reload** via `ts-node-dev`. Source files are watched for changes.

### Production Build
```bash
# Compile TypeScript to JavaScript
npm run build

# Start compiled server
npm start
```
The compiled output is placed in the `dist/` directory.

### Docker Deployment (Optional)
```bash
docker build -t odl-booking:latest .
docker run -e MONGODB_URI="mongodb+srv://..." -p 4000:4000 odl-booking:latest
```

### Environment Setup for Production
```env
NODE_ENV=production
PORT=4000
MONGODB_URI=mongodb+srv://prod_user:prod_password@cluster.mongodb.net/booking?retryWrites=true&w=majority
JWT_SECRET=<generate-a-strong-random-string>
JWT_EXPIRES_IN=7d
BCRYPT_ROUNDS=12
LOG_LEVEL=info
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=100
```

> **Security Notes**:
> * **Never commit `.env` to version control**
> * Rotate `JWT_SECRET` regularly
> * Use strong `JWT_SECRET` (min 32 characters for production)
> * Increase `BCRYPT_ROUNDS` to 12+ in production
> * Whitelist all production IPs in MongoDB Atlas Network Access

---

## 12. Code Quality & Linting

### Type Checking
```bash
npm run typecheck
```
Runs TypeScript compiler without emitting code. Catches type errors.

### Linting
```bash
npm run lint
```
Checks code style with ESLint.

### Auto-fix Linting Issues
```bash
npm run lint:fix
```

### Code Formatting
```bash
npm run format
```
Reformats code with Prettier.

---

## 13. Troubleshooting

### MongoDB Connection Issues

**Error**: `querySrv ECONNREFUSED _mongodb._tcp.cluster0...`

**Causes & Solutions**:
1. **DNS Resolver Issue** (most common on Windows):
   - The OS DNS cannot resolve MongoDB SRV records
   - **Fix**: Update `.env` to include timeout and connection parameters:
     ```env
     MONGODB_URI=mongodb+srv://...?serverSelectionTimeoutMS=30000&connectTimeoutMS=30000
     ```
   - Or manually set DNS to `8.8.8.8` (Google DNS) in Windows Network Settings

2. **IP Not Whitelisted**:
   - Your machine's IP is not in MongoDB Atlas Network Access list
   - **Fix**: Add your IP to [MongoDB Atlas Network Access](https://account.mongodb.com/account/login)

3. **Cluster is Paused**:
   - The MongoDB cluster may be paused
   - **Fix**: Resume the cluster in MongoDB Atlas Deployments

4. **Wrong Credentials**:
   - Username, password, or cluster name is incorrect
   - **Fix**: Verify connection string format and credentials in `.env`

### Port Already in Use

**Error**: `Error: listen EADDRINUSE :::4000`

**Solution**:
```bash
# Find process using port 4000 (Windows)
netstat -ano | findstr :4000

# Kill process (replace PID with actual process ID)
taskkill /PID <PID> /F

# Or use different port
PORT=5000 npm run dev
```

### Tests Failing

**Error**: Mongoose connection errors in tests

**Solution**:
1. Ensure MongoDB replica set is running:
   ```bash
   docker compose up -d
   ```
2. Clear test database:
   ```bash
   docker compose restart
   ```
3. Run tests:
   ```bash
   npm test
   ```

### High Memory Usage

**Issue**: Node process consuming too much memory

**Solutions**:
* Increase Node heap size:
  ```bash
  NODE_OPTIONS="--max-old-space-size=4096" npm run dev
  ```
* Check for memory leaks in custom code
* Optimize database queries and indexes

---

## 14. Development Workflow

### Project Structure
- **`src/modules`**: Feature modules (auth, booking, availability, etc.)
- **`src/shared`**: Reusable utilities, middleware, error handling
- **`src/config`**: Environment and database configuration
- **`tests/`**: Unit and integration tests
- **`dist/`**: Compiled JavaScript output (gitignored)

### Adding a New Feature

1. **Create module folder**:
   ```bash
   mkdir src/modules/newfeature
   ```

2. **Create files** (following the pattern):
   ```
   src/modules/newfeature/
   ├── newfeature.model.ts       # Mongoose schema
   ├── newfeature.service.ts     # Business logic
   ├── newfeature.controller.ts  # HTTP handlers
   ├── newfeature.validation.ts  # Zod schemas
   └── newfeature.routes.ts      # Route definitions
   ```

3. **Register routes** in `src/routes/index.ts`:
   ```typescript
   import newfeatureRouter from '../modules/newfeature/newfeature.routes';
   router.use('/newfeatures', newfeatureRouter);
   ```

4. **Add tests**:
   ```bash
   mkdir tests/unit/newfeature
   touch tests/unit/newfeature/newfeature.spec.ts
   ```

### Coding Standards
* **TypeScript Strict Mode**: All files must pass `tsc --noEmit`
* **No `any` Types**: Use proper typing or generics
* **Async/Await Only**: No callback-based code
* **Error Handling**: Use `AppError` subclasses for operational errors
* **Transactions**: Use MongoDB transactions for multi-document writes
* **Indexes**: Create indexes for all frequently queried fields

---

## 15. Performance Considerations

### Database Optimization
- ✅ **Indexes**: All collection queries have matching indexes
- ✅ **Transactions**: Used for atomic multi-document operations
- ✅ **Connection Pooling**: Mongoose manages connection pool automatically
- ⚠️ **N+1 Queries**: Use `.select()` to avoid fetching unnecessary fields

### Caching Strategies (Future)
- Consider Redis for session tokens
- Cache availability calculations for frequently queried resources
- Implement rate-based API response caching

### Monitoring (Recommended for Production)
- **Logging**: Pino structured logs to centralized log service (ELK, DataDog, Splunk)
- **Metrics**: Application Performance Monitoring (APM) via New Relic or DataDog
- **Alerts**: Set up alerts for error rates > 5%, response time > 1s

---

## 16. Contributing

### Commit Message Format
```
<type>(<scope>): <subject>

<body>
```

**Types**:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation
- `style`: Code formatting (no logic change)
- `refactor`: Code restructure (no logic change)
- `perf`: Performance improvement
- `test`: Test addition/modification

**Example**:
```
feat(booking): add timezone-aware availability calculation

- Implement Luxon-based slot generation
- Support DST transitions
- Add comprehensive test coverage
```

### Pull Request Checklist
- [ ] Tests pass: `npm test`
- [ ] Code formatted: `npm run format`
- [ ] No linting errors: `npm run lint`
- [ ] Type checking passes: `npm run typecheck`
- [ ] Documentation updated (if applicable)
- [ ] Commit messages follow format

---

## 17. Support & Resources

### Documentation
- **API Reference**: See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
- **Architecture Plan**: See [PLAN.md](./PLAN.md)
- **MongoDB Atlas**: https://docs.atlas.mongodb.com/
- **Luxon Timezone Docs**: https://moment.github.io/luxon/
- **Express.js Guide**: https://expressjs.com/

### Getting Help
- Check [Troubleshooting](#13-troubleshooting) section
- Review existing tests for usage examples
- Open an issue with reproduction steps

---

## 18. License

This project is private and confidential. Unauthorized copying or distribution is prohibited.

---

## 19. Version History

| Version | Date | Changes |
|---|---|---|
| 1.0.0 | June 2026 | Initial release - Phase 0 complete |

---

**Last Updated**: June 4, 2026  
**Maintainer**: ODL Booking Team
