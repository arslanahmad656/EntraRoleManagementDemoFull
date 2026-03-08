# Orders and Dispatch Management Demo

Production-grade, demo-focused full-stack Next.js application for a realistic operations domain.

This application is the real business app. It authenticates users with Microsoft Entra ID, authorizes business capabilities with the app's Entra roles, enforces a separate local lifecycle state in PostgreSQL, and delegates guest onboarding and role-management flows to an already-existing orchestration API.

Version 1 rule: this app does not call Microsoft Graph directly for onboarding/admin flows.

## Contents

- Overview
- Goals and non-goals
- Technology stack
- High-level architecture
- Business domain
- Route catalog
- Authentication and authorization
- Local user lifecycle
- Orchestration API integration
- Application flows
- Database design
- Folder structure
- Environment variables
- Local development setup
- Docker setup
- Database operations
- Seed data
- Demo runbooks
- Scripts reference
- Security notes
- Troubleshooting
- Known constraints

## Overview

The app models an operations console used by internal staff and approved external partners for:

- viewing order pipelines
- reviewing and updating dispatch execution
- adding order notes
- managing local user lifecycle state
- inviting and onboarding guest users through an external orchestration service
- re-driving guest invitation redemption
- ensuring target-app role assignments

The key business rule is intentional and strict:

- authenticating with Microsoft Entra ID is not enough
- the user must also have a local user record with `status = Active`

That means a user can successfully sign in but still be blocked from business actions until a local admin activates the account.

## Goals and Non-Goals

### Goals

- Use Microsoft Entra ID for real interactive authentication.
- Capture Entra identity data and roles after sign-in.
- Persist local business users in PostgreSQL.
- Enforce local lifecycle state before any business action.
- Integrate with the existing orchestration API exactly through its documented contract.
- Keep orchestration access strictly server-side.
- Provide a clean demo UI for operations and admin flows.

### Non-goals

- No direct browser-to-orchestration API calls.
- No Microsoft Graph onboarding/invitation logic in this app.
- No automated tests in version 1.
- No redesign or replacement of the external orchestration service.

## Technology Stack

### Core framework

- Next.js 16 App Router
- React 19
- TypeScript
- pnpm

### Data and validation

- PostgreSQL
- Prisma 7
- Zod

### Authentication

- Auth.js / NextAuth v5 beta
- Microsoft Entra ID provider

### UI

- Tailwind CSS v4
- shadcn/ui
- React Hook Form
- TanStack Table
- Lucide icons

### Runtime and delivery

- Docker
- docker-compose

## High-Level Architecture

### Main components

1. Browser
2. Next.js application
3. PostgreSQL database
4. Microsoft Entra ID
5. External orchestration API

### Logical responsibilities

#### Next.js app

- renders all business UI
- handles interactive sign-in through Entra
- stores and reads local business data
- enforces lifecycle and role guards
- obtains app-only tokens for the orchestration API with the real app registration credentials
- calls orchestration endpoints from trusted server-side code only

#### PostgreSQL

- stores local users
- stores role snapshots
- stores customers, orders, dispatch jobs, drivers, notes, and audit events

#### Microsoft Entra ID

- authenticates the user interactively
- supplies tenant, object ID, preferred username, display name, and token roles

#### Orchestration API

- owns guest onboarding and admin orchestration operations
- validates bearer JWT signature, issuer, audience, and role claim
- receives app-only tokens from this app via client credentials

## Business Domain

The app is built around an operations domain: Orders and Dispatch Management.

### Main entities

- `users`
- `userRoleSnapshots`
- `customers`
- `orders`
- `dispatchJobs`
- `drivers`
- `orderNotes`
- `auditEvents`

### Business capabilities

- operations dashboard
- order pipeline review
- order note authoring
- dispatch board updates
- local user activation/suspension/disabling
- guest lookup and invitation administration

## Route Catalog

### Public and lifecycle routes

| Route | Purpose | Access |
|---|---|---|
| `/` | Root resolver route; redirects based on auth + local status | Public |
| `/login` | Sign-in screen using Microsoft Entra ID | Public |
| `/pending-activation` | Block page for locally pending users | Authenticated |
| `/suspended` | Block page for suspended users | Authenticated |
| `/disabled` | Block page for disabled users | Authenticated |
| `/unauthorized` | Role-based authorization failure page | Public |

### Protected application routes

| Route | Purpose | Access |
|---|---|---|
| `/dashboard` | KPI dashboard, order mix, recent audit events | `Active` + operations read role |
| `/orders` | Orders pipeline | `Active` + operations read role |
| `/orders/[orderId]` | Order detail, dispatch context, note entry | `Active` + operations read role |
| `/dispatch` | Dispatch board and driver allocation | `Active` + operations read role |
| `/admin/invitations` | Guest invite UI using orchestration role catalog | `Active` + `RealApp.Admin` |
| `/admin/users` | Local user management, guest lookup, redrive, ensure roles | `Active` + `RealApp.Admin` |

### Auth route handler

| Route | Purpose |
|---|---|
| `/api/auth/[...nextauth]` | Auth.js route handler for login/session/logout |

## Authentication and Authorization

### Authentication model

Interactive sign-in is handled by Auth.js with the Microsoft Entra ID provider.

Relevant implementation:

- `src/auth.ts`
- `src/app/api/auth/[...nextauth]/route.ts`
- `src/lib/auth/entra-profile.ts`
- `src/lib/auth/sync-user.ts`

### Sign-in flow

1. User lands on `/login`.
2. User clicks "Continue with Microsoft Entra ID".
3. Auth.js redirects to Microsoft Entra ID.
4. Entra returns an authenticated profile and token context.
5. The app maps the Entra profile into the local `EntraIdentity` shape.
6. The app upserts a local user record if one does not exist.
7. First-time users default to `PendingActivation`.
8. A `UserRoleSnapshot` row is stored with the current token roles.
9. `lastLoginAt` is updated.
10. Auth.js session JWT is enriched with:
    - local user id
    - Entra tenant id
    - Entra object id
    - preferred username
    - token roles

### Data captured from Entra

- tenant id
- object id
- email
- preferred username
- display name
- token roles

### Authorization model

There are two distinct checks:

1. identity check
   - is the user authenticated in Entra?
2. business access check
   - does the local user exist and have `status = Active`?
   - does the token contain one of the required app roles?

### Guard helpers

Defined in `src/lib/auth/guards.ts`:

- `requireAuthenticated()`
- `requireActiveUser()`
- `requireEntraRole(...roles)`
- `requireBusinessAccess(...roles)`

### Current app role constants

Defined in `src/lib/app-roles.ts`:

- `RealApp.Admin`
- `RealApp.Dispatcher`
- `RealApp.Operations`
- `RealApp.Viewer`

### Role groups

- Admin capability:
  - `RealApp.Admin`
- Viewer read:
  - `RealApp.Admin`
  - `RealApp.Dispatcher`
  - `RealApp.Operations`
  - `RealApp.Viewer`
- Operations features:
  - `RealApp.Admin`
  - `RealApp.Operations`
- Dispatch write:
  - `RealApp.Admin`
  - `RealApp.Dispatcher`

### Access matrix

| Area | Read access | Write/admin access |
|---|---|---|
| Dashboard | `RealApp.Operations` or `RealApp.Admin` | none |
| Orders list/detail | viewer read roles depending on page logic | order note creation requires `RealApp.Operations` or `RealApp.Admin` |
| Dispatch board page | `RealApp.Dispatcher` or `RealApp.Admin` | dispatch updates require `RealApp.Dispatcher` or `RealApp.Admin` |
| Admin invitations | `RealApp.Admin` | `RealApp.Admin` |
| Admin user lifecycle tools | `RealApp.Admin` | `RealApp.Admin` |
| Guest lookup/redrive/ensure roles | `RealApp.Admin` | `RealApp.Admin` |

## Local User Lifecycle

### States

- `PendingActivation`
- `Active`
- `Suspended`
- `Disabled`

### Redirect behavior

- unauthenticated -> `/login`
- `PendingActivation` -> `/pending-activation`
- `Suspended` -> `/suspended`
- `Disabled` -> `/disabled`

### Lifecycle meaning

#### PendingActivation

- user authenticated successfully
- local record exists
- business actions are blocked
- common case for first-time users and freshly invited guests

#### Active

- user may access business routes if token role checks also pass

#### Suspended

- user still exists locally
- sign-in may still succeed
- business actions are blocked until admin restoration

#### Disabled

- user is fully blocked at the business layer
- sign-in alone does not restore access

## Orchestration API Integration

The app integrates with the orchestration API through a server-only client in:

- `src/lib/orchestration/client.ts`
- `src/lib/orchestration/dto.ts`

### Important integration rules

- only server-side code may call the orchestration API
- browser code never receives orchestration tokens
- the app uses OAuth 2.0 client credentials
- requested scope is:
  - `<ORCHESTRATION_API_AUDIENCE>/.default`

### Protected orchestration endpoints used

- `POST /api/guests/invite`
- `POST /api/guests/:entraUserId/redrive`
- `GET /api/guests/by-email/:email`
- `POST /api/role-assignments/ensure`
- `GET /api/target-app/roles`

### Token acquisition flow

1. Build token URL:
   - `https://login.microsoftonline.com/<tenant>/oauth2/v2.0/token`
2. Send `grant_type=client_credentials`
3. Send the real app registration client id and client secret
4. Request `<ORCHESTRATION_API_AUDIENCE>/.default`
5. Cache the resulting token in memory until close to expiry

### Token caching algorithm

Implemented in `getAccessTokenForOrchestrationApi()`.

Logic:

1. if cached token exists
2. and expiry is more than 60 seconds away
3. return cached token
4. otherwise request a new token
5. cache the new token with `expiresAt`

### Role catalog rule

Assignable admin roles are not hardcoded.

The invite and ensure-role UI obtains selectable roles from:

- `GET /api/target-app/roles`

This is an explicit business rule in the app.

### Error handling

The orchestration client:

- validates responses with Zod
- throws structured `OrchestrationApiError` on HTTP failures
- exposes `getOrchestrationErrorMessage()` for UI-safe messaging

### Note on DTO strictness

The invite request and role catalog DTOs are strict because the contract was provided explicitly.

The guest lookup, redrive response, and ensure-role response DTOs are intentionally more permissive because only partial response shape information was available at implementation time.

## Application Flows

### Flow 1: User login and local synchronization

1. User signs in with Entra.
2. JWT callback maps Entra profile to the local identity shape.
3. App tries to find an existing user by:
   - local user id from token
   - or `(entraTenantId, entraObjectId)`
   - or email
4. If user exists:
   - update identity fields
   - update `lastLoginAt`
5. If user does not exist:
   - create local user
   - set `status = PendingActivation`
6. Save a new `UserRoleSnapshot`.
7. Enrich session with local and Entra metadata.

### Flow 2: Protected business access

1. Page or action calls `requireBusinessAccess(...roles)`.
2. Guard checks session.
3. Guard resolves local user.
4. Guard checks lifecycle status.
5. Guard checks token roles.
6. Request proceeds only if all checks pass.

### Flow 3: Guest invitation

Implemented primarily in:

- `src/components/admin/invite-guest-form.tsx`
- `src/lib/actions/admin.ts`

Algorithm:

1. Validate invite payload with Zod.
2. Require `Active` local user plus admin role.
3. Call orchestration `POST /api/guests/invite`.
4. Upsert local user as `PendingActivation`.
5. Set `invitedAt`.
6. Store audit event.
7. Revalidate admin pages.
8. Return orchestration result to UI.

### Flow 4: Guest lookup

1. Validate email.
2. Require admin business access.
3. Call orchestration `GET /api/guests/by-email/:email`.
4. Store audit event.
5. Render orchestration response to the admin UI.

### Flow 5: Invitation redrive

1. Validate Entra user ID and redirect URL.
2. Require admin business access.
3. Call orchestration `POST /api/guests/:entraUserId/redrive`.
4. Store audit event.
5. Revalidate admin pages.

### Flow 6: Ensure role assignments

1. Validate guest Entra user ID and selected role values.
2. Require admin business access.
3. Call orchestration `POST /api/role-assignments/ensure`.
4. Store audit event with requested roles.
5. Revalidate admin pages.

### Flow 7: Local user status update

1. Validate target user id and lifecycle status.
2. Require admin business access.
3. Update the local user status.
4. Set matching lifecycle timestamp:
   - `activatedAt`
   - `suspendedAt`
   - `disabledAt`
5. Record audit event.
6. Revalidate admin pages and dashboard.

### Flow 8: Dispatch update

Implemented in `src/lib/actions/dispatch.ts`.

Algorithm:

1. Validate dispatch job id, driver id, status, and checkpoint.
2. Require dispatch write access.
3. Load the existing dispatch job.
4. Update:
   - driver assignment
   - dispatch status
   - checkpoint
   - `actualDepartureAt` when status becomes `InTransit`
   - `completedAt` when status becomes `Delivered`
5. Recompute driver availability for:
   - previous driver
   - new driver
6. Store an audit event.
7. Revalidate dashboard, dispatch, and related order pages.

### Driver status synchronization algorithm

When a dispatch job changes drivers or status:

1. count active jobs for a driver
2. active means status is not `Delivered` or `Cancelled`
3. if count > 0, set driver status to `Assigned`
4. otherwise set driver status to `Available`

### Flow 9: Add order note

Implemented in `src/lib/actions/orders.ts`.

Algorithm:

1. validate note body and target order id
2. require dispatch write access
3. verify target order exists
4. create `OrderNote`
5. write `AuditEvent`
6. revalidate dashboard and order views

## Database Design

The database schema lives in:

- `prisma/schema.prisma`
- `prisma/migrations/0001_init/migration.sql`

Prisma 7 runtime config lives in:

- `prisma.config.ts`

### Enumerations

#### `UserStatus`

- `PendingActivation`
- `Active`
- `Suspended`
- `Disabled`

#### `OrderStatus`

- `Draft`
- `Confirmed`
- `Packed`
- `ReadyForDispatch`
- `InTransit`
- `Delivered`
- `OnHold`
- `Cancelled`

#### `DispatchJobStatus`

- `Queued`
- `Assigned`
- `Loading`
- `InTransit`
- `Delivered`
- `Delayed`
- `Cancelled`

#### `DriverStatus`

- `Available`
- `Assigned`
- `OffDuty`
- `Inactive`

#### `AuditSeverity`

- `Info`
- `Warning`
- `Critical`

### Tables

| Table | Purpose |
|---|---|
| `User` | Local user record, lifecycle state, Entra identity mapping |
| `UserRoleSnapshot` | Historical snapshots of token roles seen at login |
| `Customer` | Business customers/accounts |
| `Order` | Commercial order record |
| `DispatchJob` | Execution job for an order |
| `Driver` | Driver/vehicle availability and assignments |
| `OrderNote` | Operational commentary added by authorized users |
| `AuditEvent` | Business and admin audit trail |

### Important keys and constraints

- `User.email` is unique
- `(User.entraTenantId, User.entraObjectId)` is unique
- `Customer.accountCode` is unique
- `Order.orderNumber` is unique
- `DispatchJob.jobNumber` is unique
- `Driver.driverCode` is unique

### Relationship summary

- one `Customer` -> many `Order`
- one `Order` -> many `DispatchJob`
- one `Order` -> many `OrderNote`
- one `Driver` -> many `DispatchJob`
- one `User` -> many `UserRoleSnapshot`
- one `User` -> many `OrderNote`
- one `User` -> many `AuditEvent` as actor

### Local user fields of interest

| Field | Meaning |
|---|---|
| `entraTenantId` | Entra tenant mapping |
| `entraObjectId` | Entra object id |
| `status` | local lifecycle gate |
| `invitedAt` | local onboarding timestamp |
| `lastLoginAt` | last successful login |
| `activatedAt` | timestamp when locally activated |
| `suspendedAt` | timestamp when suspended |
| `disabledAt` | timestamp when disabled |

## Folder Structure

```text
.
├─ prisma/
│  ├─ migrations/
│  ├─ schema.prisma
│  └─ seed.ts
├─ src/
│  ├─ app/
│  │  ├─ (app)/
│  │  │  ├─ admin/
│  │  │  ├─ dashboard/
│  │  │  ├─ dispatch/
│  │  │  └─ orders/
│  │  ├─ api/auth/[...nextauth]/
│  │  ├─ login/
│  │  ├─ pending-activation/
│  │  ├─ suspended/
│  │  ├─ disabled/
│  │  └─ unauthorized/
│  ├─ components/
│  │  ├─ admin/
│  │  ├─ auth/
│  │  ├─ data/
│  │  ├─ dispatch/
│  │  ├─ layout/
│  │  ├─ orders/
│  │  ├─ shared/
│  │  └─ ui/
│  ├─ lib/
│  │  ├─ actions/
│  │  ├─ auth/
│  │  ├─ orchestration/
│  │  ├─ validation/
│  │  ├─ prisma.ts
│  │  ├─ env.ts
│  │  └─ audit.ts
│  └─ types/
└─ docker-compose.yml
```

### Important files

| File | Purpose |
|---|---|
| `src/auth.ts` | Auth.js bootstrap and callbacks |
| `src/lib/auth/guards.ts` | access control helpers |
| `src/lib/prisma.ts` | Prisma client with `@prisma/adapter-pg` |
| `src/lib/orchestration/client.ts` | server-only orchestration client |
| `src/lib/actions/admin.ts` | admin server actions |
| `src/lib/actions/dispatch.ts` | dispatch mutation actions |
| `src/lib/actions/orders.ts` | order note action |
| `prisma/schema.prisma` | data model |
| `prisma/seed.ts` | demo seed script |
| `prisma.config.ts` | Prisma 7 config |

## Environment Variables

Copy `.env.example` to `.env`.

### Required variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `AUTH_SECRET` | Auth.js signing secret |
| `AUTH_MICROSOFT_ENTRA_ID_ID` | Entra app client id for interactive sign-in |
| `AUTH_MICROSOFT_ENTRA_ID_SECRET` | Entra app client secret |
| `AUTH_MICROSOFT_ENTRA_ID_ISSUER` | Entra issuer URL |
| `APP_BASE_URL` | public URL of this app |
| `ORCHESTRATION_API_BASE_URL` | base URL of the existing orchestration API |
| `ORCHESTRATION_API_AUDIENCE` | audience/scope prefix for orchestration API |
| `REALAPP_TOKEN_TENANT_ID` | Entra tenant for the real app registration that requests the app-only orchestration token |
| `REALAPP_TOKEN_CLIENT_ID` | real app client id used for client credentials against the orchestration API audience |
| `REALAPP_TOKEN_CLIENT_SECRET` | real app client secret used to obtain the app-only token; do not use the orchestration app secret |

### Example

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/orders_dispatch?schema=public"
AUTH_SECRET="replace-with-a-long-random-secret"
AUTH_MICROSOFT_ENTRA_ID_ID="00000000-0000-0000-0000-000000000001"
AUTH_MICROSOFT_ENTRA_ID_SECRET="replace-with-your-entra-client-secret"
AUTH_MICROSOFT_ENTRA_ID_ISSUER="https://login.microsoftonline.com/00000000-0000-0000-0000-000000000000/v2.0"
APP_BASE_URL="http://localhost:3000"
ORCHESTRATION_API_BASE_URL="https://orchestration.example.com"
ORCHESTRATION_API_AUDIENCE="api://orchestration-api"
REALAPP_TOKEN_TENANT_ID="00000000-0000-0000-0000-000000000000"
REALAPP_TOKEN_CLIENT_ID="00000000-0000-0000-0000-000000000002"
REALAPP_TOKEN_CLIENT_SECRET="replace-with-your-real-app-client-secret"
```

### Real app caller credentials

The `REALAPP_TOKEN_*` variables are the credentials of this real business application registration.

They are used only to obtain an app-only access token for the orchestration API audience via client credentials.

Do not configure these values with the orchestration API application's secret. The orchestration API is the resource being called, not the caller identity used to request the token.

## Local Development Setup

### Prerequisites

- Node.js 22+
- pnpm
- Docker Desktop or a local PostgreSQL instance

### Recommended setup

1. Install dependencies.

```bash
pnpm install
```

2. Create `.env` from `.env.example`.

3. Start PostgreSQL.

```bash
docker compose up -d db
```

4. Apply the migration.

```bash
pnpm prisma migrate deploy
```

5. Seed demo data.

```bash
pnpm db:seed
```

6. Start the development server.

```bash
pnpm dev
```

7. Open:

```text
http://localhost:3000
```

### If you prefer local PostgreSQL instead of Docker

Use your own `DATABASE_URL` and run:

```bash
pnpm prisma migrate deploy
pnpm db:seed
pnpm dev
```

## Docker Setup

### Files

- `Dockerfile`
- `docker-compose.yml`
- `.dockerignore`

### Full stack startup

```bash
docker compose up --build
```

### What compose does

- starts PostgreSQL 16
- starts the Next.js app
- runs `prisma migrate deploy`
- starts the production server with `pnpm start`

### Seed after first boot

```bash
docker compose exec app pnpm db:seed
```

## Database Operations

### Generate Prisma client

```bash
pnpm db:generate
```

### Create a development migration

```bash
pnpm db:migrate
```

### Push schema without a migration

```bash
pnpm db:push
```

### Open Prisma Studio

```bash
pnpm db:studio
```

### Production-safe migration apply

```bash
pnpm prisma migrate deploy
```

### Notes about Prisma 7

- schema datasource URL is configured in `prisma.config.ts`
- runtime Prisma client uses `@prisma/adapter-pg`
- `DATABASE_URL` must exist at runtime or Prisma client initialization will fail

## Seed Data

The seed script lives at `prisma/seed.ts`.

### Seed contents

- 3 local users
- 3 role snapshots
- 3 customers
- 3 drivers
- 4 orders
- 4 dispatch jobs
- 3 order notes
- 3 audit events

### Seeded users

| Email | Local status | Notes |
|---|---|---|
| `admin.ops@example.com` | `Active` | seeded admin persona |
| `dispatch.manager@example.com` | `Active` | seeded dispatch operator |
| `partner.dispatch@example.com` | `PendingActivation` | seeded partner invite demo user |

### Sample role snapshots

- admin user:
  - `RealApp.Admin`
  - `RealApp.Operations`
- dispatch manager:
  - `RealApp.Operations`
  - `RealApp.Dispatcher`
- partner dispatcher:
  - `RealApp.Dispatcher`

## Demo Runbooks

### Demo 1: Show the login and lifecycle gate

1. Go to `/login`.
2. Sign in with an Entra user that does not yet exist locally.
3. Observe local user creation with `PendingActivation`.
4. Observe redirect to `/pending-activation`.

### Demo 2: Admin activates a user

1. Sign in as an admin-capable user.
2. Open `/admin/users`.
3. Filter to `PendingActivation` if needed.
4. Change the target user to `Active`.
5. User can now access business routes on next session load.

### Demo 3: Invite a guest

1. Open `/admin/invitations`.
2. Confirm that role options come from the orchestration role catalog.
3. Enter guest email, display name, redirect URL, selected roles, and idempotency key.
4. Submit.
5. Observe:
   - orchestration response
   - local user upsert as `PendingActivation`
   - audit event written

### Demo 4: Lookup a guest by email

1. Open `/admin/users`.
2. Use the guest lookup tab.
3. Enter guest email.
4. Observe orchestration result payload.

### Demo 5: Redrive invitation

1. Open `/admin/users`.
2. Use the redrive tab.
3. Enter guest Entra user ID and redirect URL.
4. Submit.
5. Observe orchestration response and audit event.

### Demo 6: Ensure role assignments

1. Open `/admin/users`.
2. Use the ensure roles tab.
3. Enter guest Entra user ID.
4. Select roles from the fetched target-app catalog.
5. Submit.

### Demo 7: Dispatch execution update

1. Open `/dispatch`.
2. Select a driver, status, and checkpoint on a dispatch card.
3. Save the update.
4. Observe:
   - dispatch status change
   - driver status recalculation
   - dashboard/order revalidation
   - audit event

## Scripts Reference

| Command | Purpose |
|---|---|
| `pnpm dev` | run dev server |
| `pnpm build` | generate Prisma client and build production app |
| `pnpm start` | start production app |
| `pnpm lint` | run ESLint |
| `pnpm db:generate` | generate Prisma client |
| `pnpm db:migrate` | create/apply migration in development |
| `pnpm db:push` | push schema directly |
| `pnpm db:seed` | execute seed script |
| `pnpm db:studio` | open Prisma Studio |

## Security Notes

- Entra session data alone does not unlock business actions.
- Every business mutation is guarded server-side.
- Orchestration access tokens are never exposed to the browser.
- Orchestration API calls are isolated in server-only modules.
- Admin role selection is catalog-driven, not hardcoded in the UI.
- Audit events are recorded for critical admin and business mutations.
- Validation is enforced with Zod before orchestration or database writes.

## Troubleshooting

### The app redirects me to `/pending-activation` after successful sign-in

Expected behavior if the local user is new or not yet activated.

Resolution:

- activate the user in `/admin/users`
- or seed the user as `Active`

### The app redirects me to `/unauthorized`

Your token roles do not satisfy the required route or action role check.

Check:

- Entra app role assignment
- token role claim contents
- local status is `Active`

### Orchestration requests fail

Check:

- `ORCHESTRATION_API_BASE_URL`
- `ORCHESTRATION_API_AUDIENCE`
- `REALAPP_TOKEN_TENANT_ID`
- `REALAPP_TOKEN_CLIENT_ID`
- `REALAPP_TOKEN_CLIENT_SECRET`
- whether the caller app has permission to request app-only tokens
- whether the caller credentials belong to the real app registration rather than the orchestration API registration
- whether the orchestration API trusts the caller audience/issuer/role claim

### Prisma client fails to start

Common causes:

- `DATABASE_URL` is missing
- PostgreSQL is not running
- credentials are wrong
- migration was not applied

### Build passes but runtime data is missing

Common causes:

- database was not seeded
- local user is not `Active`
- orchestration API is unavailable
- Entra configuration points to the wrong tenant or app registration

## Known Constraints

- No automated tests are included by design for this demo app.
- Guest lookup, redrive response, and ensure-role response DTOs are permissive where the orchestration response shape was not fully specified.
- This app assumes the orchestration API already exists and is correctly configured externally.
- This app does not implement direct Graph invitation or role-assignment logic.

## Build Verification

The project has been verified with:

```bash
pnpm lint
pnpm build
```

The production build succeeds with placeholder environment values. At runtime, real Entra credentials, a real database connection, and a reachable orchestration API are required for full behavior.
