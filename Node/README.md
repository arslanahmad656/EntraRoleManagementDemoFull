# Entra Graph Orchestration Service

Production-grade Node.js backend for Microsoft Entra guest onboarding and Microsoft Graph app role orchestration. This service is intentionally business-agnostic: it exposes internal APIs another backend can call to invite guests, redrive redemption, resolve target application roles, and ensure app role assignments against a configured target application.

## Why Fastify

Fastify was chosen over Express for this service because it is a cleaner fit for a backend-only orchestration API:

- Native Pino integration keeps structured logging simple and fast.
- Plugin encapsulation keeps auth, OpenAPI, rate limiting, and route registration predictable.
- Zod + Fastify schema integration produces clean runtime validation and OpenAPI output with less glue code.
- The smaller surface area is easier to keep production-grade in an internal service with no UI concerns.

## What It Does

- Invites external users into the tenant as guests.
- Reads Microsoft Graph before write operations to avoid duplicate invites and duplicate role assignments.
- Resolves target application app roles dynamically by `value` instead of hardcoding role IDs.
- Assigns missing app roles only and verifies visibility after write.
- Supports guest redemption reset/redrive with the Graph invitation flow.
- Uses PostgreSQL only for operational state, idempotency, audit, and troubleshooting.
- Exposes Swagger/OpenAPI and machine-to-machine protected internal APIs.

## Architecture

Graph and Entra are the source of truth. PostgreSQL is not treated as an identity store.

Source-of-truth rule:

- All identity, guest-state, invitation, target-role, and assignment decisions are made from live Microsoft Graph reads.
- PostgreSQL is used only for request tracking, idempotency coordination, audit history, and troubleshooting metadata.
- A stored DB result is never used as authoritative identity or authorization state.
- Repeated idempotent requests are re-evaluated against Graph instead of returning a cached DB state snapshot.

`src/`

- `app/`: app builder and server bootstrap
- `config/`: environment validation
- `modules/auth/`: inbound JWT validation and admin role guard
- `modules/graph/`: Graph client abstraction and Microsoft Graph adapter
- `modules/guests/`: invite, redrive, and guest lookup workflows
- `modules/roleAssignments/`: role resolution, idempotent assignment, verification
- `modules/targetApplications/`: target app role catalog and config verification
- `modules/health/`: health and readiness endpoints
- `modules/audit/`: audit persistence and logging
- `infra/db/`: Prisma client and readiness probe
- `infra/http/`: request correlation and problem-details error handling
- `infra/logging/`: Pino logger setup
- `shared/`: shared errors, schemas, and utilities

## Data Layer Schema

The data layer is operational only. It supports idempotency, auditability, request tracking, and troubleshooting. It does not replace Microsoft Entra as the identity source of truth.

Source files:

- Prisma schema: [prisma/schema.prisma](/d:/Inteltum/Full/Node/prisma/schema.prisma)
- SQL migration: [prisma/migrations/20260308000100_init/migration.sql](/d:/Inteltum/Full/Node/prisma/migrations/20260308000100_init/migration.sql)

PostgreSQL tables used by the service:

### `orchestration_requests`

Tracks request idempotency and operation execution state.

| Column            | Type             | Notes                                                      |
| ----------------- | ---------------- | ---------------------------------------------------------- |
| `id`              | `uuid`           | Primary key                                                |
| `idempotency_key` | `text nullable`  | Unique together with `operation_type`                      |
| `operation_type`  | `enum`           | `INVITE_GUEST`, `REDRIVE_GUEST`, `ENSURE_ROLE_ASSIGNMENTS` |
| `requested_by`    | `text`           | Caller identity for auditability                           |
| `payload_json`    | `jsonb`          | Normalized request payload                                 |
| `status`          | `enum`           | `PENDING`, `COMPLETED`, `FAILED`                           |
| `result_json`     | `jsonb nullable` | Result payload or failure details                          |
| `created_at`      | `timestamptz`    | Creation timestamp                                         |
| `updated_at`      | `timestamptz`    | Last update timestamp                                      |

### `guest_linkages`

Caches the latest known guest linkage and redemption state pulled from Graph.

| Column                                 | Type                   | Notes                                    |
| -------------------------------------- | ---------------------- | ---------------------------------------- |
| `id`                                   | `uuid`                 | Primary key                              |
| `external_email`                       | `text`                 | External email address, unique           |
| `entra_user_id`                        | `text`                 | Microsoft Entra user object ID, unique   |
| `invited_user_email`                   | `text nullable`        | Email used in the invitation flow        |
| `user_type`                            | `text nullable`        | Expected to be `Guest` when applicable   |
| `external_user_state`                  | `text nullable`        | Example: `PendingAcceptance`, `Accepted` |
| `external_user_state_change_date_time` | `timestamptz nullable` | Last state change from Graph             |
| `last_invitation_sent_at`              | `timestamptz nullable` | Last invite send/redrive time            |
| `last_redrive_at`                      | `timestamptz nullable` | Last redemption reset time               |
| `created_at`                           | `timestamptz`          | Creation timestamp                       |
| `updated_at`                           | `timestamptz`          | Last update timestamp                    |

### `app_role_grants`

Stores the latest verified target-app role grants for troubleshooting and quick local context.

| Column                  | Type          | Notes                                           |
| ----------------------- | ------------- | ----------------------------------------------- |
| `id`                    | `uuid`        | Primary key                                     |
| `entra_user_id`         | `text`        | Microsoft Entra user object ID                  |
| `target_app_object_id`  | `text`        | Target enterprise application object ID         |
| `target_app_role_id`    | `text`        | Graph app role GUID                             |
| `target_app_role_value` | `text`        | Logical role value such as `RealApp.Dispatcher` |
| `granted_at`            | `timestamptz` | Time recorded as granted                        |
| `last_verified_at`      | `timestamptz` | Last verification timestamp                     |

Unique key: `entra_user_id + target_app_object_id + target_app_role_id`

### `audit_events`

Persists structured audit history for sensitive orchestration actions.

| Column           | Type          | Notes                      |
| ---------------- | ------------- | -------------------------- |
| `id`             | `uuid`        | Primary key                |
| `correlation_id` | `text`        | Request correlation ID     |
| `event_type`     | `text`        | Event name                 |
| `severity`       | `text`        | `info`, `warn`, or `error` |
| `payload_json`   | `jsonb`       | Structured audit payload   |
| `created_at`     | `timestamptz` | Event creation timestamp   |

## Environment Variables

| Variable                              | Required | Purpose                                                                     |
| ------------------------------------- | -------- | --------------------------------------------------------------------------- |
| `PORT`                                | Yes      | HTTP port                                                                   |
| `NODE_ENV`                            | Yes      | `development`, `test`, or `production`                                      |
| `DATABASE_URL`                        | Yes      | PostgreSQL connection string                                                |
| `ENTRA_TENANT_ID`                     | Yes      | Tenant ID used by the orchestration service principal                       |
| `ORCHESTRATION_CLIENT_ID`             | Yes      | Client ID of the orchestration app registration                             |
| `ORCHESTRATION_CLIENT_SECRET`         | Yes      | Client secret used for Graph client credentials flow                        |
| `GRAPH_SCOPE`                         | Yes      | Usually `https://graph.microsoft.com/.default`                              |
| `TARGET_APP_CLIENT_ID`                | Yes      | Global app ID of the target application definition                          |
| `TARGET_ENTERPRISE_APP_OBJECT_ID`     | Yes      | Tenant-local service principal object ID of the target enterprise app       |
| `INVITE_REDIRECT_URL`                 | Yes      | Default redirect URL used when the caller omits `redirectUrl`               |
| `INBOUND_JWT_ISSUER`                  | Yes      | Expected issuer of inbound bearer tokens                                    |
| `INBOUND_JWT_AUDIENCE`                | Yes      | Expected audience of inbound bearer tokens                                  |
| `INBOUND_JWT_JWKS_URI`                | Yes      | JWKS endpoint used to validate inbound token signatures                     |
| `INBOUND_JWT_ADMIN_ROLE`              | Yes      | Required admin role claim value for protected Graph orchestration endpoints |
| `INBOUND_JWT_ROLE_CLAIM`              | No       | Claim name used to read caller roles, defaults to `roles`                   |
| `INBOUND_JWT_CLOCK_TOLERANCE_SECONDS` | No       | Allowed JWT clock skew during token validation, defaults to `5`             |

See [.env.example](/d:/Inteltum/Full/Node/.env.example).

## How Target App Variables Are Used

- `TARGET_ENTERPRISE_APP_OBJECT_ID` is the tenant-local service principal object ID. It is used as the Graph `resourceId` when assigning app roles and as the primary lookup key for the target enterprise application.
- `TARGET_APP_CLIENT_ID` is the global application/client ID. The service uses it as a safety check after loading the service principal by object ID. If the fetched service principal `appId` does not match `TARGET_APP_CLIENT_ID`, the service fails readiness and role operations rather than assigning roles against the wrong enterprise app.

In short: the object ID is required for role assignment; the client ID is used to prove the object ID points at the intended application.

## Required Microsoft Graph Application Permissions

Grant these to the orchestration app registration and admin-consent them in the tenant:

- `User.Read.All`
  Used to locate users by email, inspect guest state, and read user records before write operations.
- `User.Invite.All`
  Used to create guest invitations.
- `User.ReadWrite.All`
  Required for the reset-redemption invitation flow.
- `Application.Read.All`
  Used to read the target service principal and its app role catalog.
- `AppRoleAssignment.ReadWrite.All`
  Used to assign application roles to users.
- `Directory.Read.All`
  Used by this implementation to read existing user app role assignments before writing and to verify assignments after write.

Relevant Microsoft docs:

- `POST /invitations`: https://learn.microsoft.com/en-us/graph/api/invitation-post?view=graph-rest-1.0
- reset redemption guidance: https://learn.microsoft.com/en-us/entra/external-id/reset-redemption-status
- `POST /users/{id}/appRoleAssignments`: https://learn.microsoft.com/en-us/graph/api/user-post-approleassignments?view=graph-rest-1.0
- `GET /servicePrincipals/{id}`: https://learn.microsoft.com/en-us/graph/api/serviceprincipal-get?view=graph-rest-1.0

## Local Setup

1. Enable pnpm via Corepack:

```bash
corepack enable
```

2. Create your local env file:

```bash
copy .env.example .env
```

3. Start PostgreSQL:

```bash
docker compose up -d postgres
```

4. Install dependencies:

```bash
corepack pnpm install
```

5. Apply migrations:

```bash
corepack pnpm prisma:migrate:deploy
```

6. Start the service:

```bash
corepack pnpm dev
```

The API will be available at `http://localhost:3000`.

## Docker

Run the full stack:

```bash
docker compose up --build
```

The container entrypoint runs `prisma migrate deploy` before starting the API.

## API Surface

- `POST /api/guests/invite`
- `POST /api/guests/:entraUserId/redrive`
- `GET /api/guests/by-email/:email`
- `POST /api/role-assignments/ensure`
- `GET /api/target-app/roles`
- `GET /api/health`
- `GET /api/ready`

Swagger UI is exposed at `GET /docs`. A generated OpenAPI document is committed at [openapi/openapi.json](/d:/Inteltum/Full/Node/openapi/openapi.json).

## Authentication and Authorization

The service has two separate security contexts:

- Inbound caller authentication and authorization
- Outbound Microsoft Graph authentication and authorization

### Inbound caller authentication

Protected routes are intended for server-to-server callers only.

Current protected routes:

- `POST /api/guests/invite`
- `POST /api/guests/:entraUserId/redrive`
- `GET /api/guests/by-email/:email`
- `POST /api/role-assignments/ensure`
- `GET /api/target-app/roles`

Current unprotected routes:

- `GET /api/health`
- `GET /api/ready`
- `GET /docs`

Protected routes require an `Authorization: Bearer <token>` header.

The service validates inbound JWTs by:

1. Extracting the bearer token from the `Authorization` header.
2. Validating the token signature against `INBOUND_JWT_JWKS_URI`.
3. Validating the token issuer against `INBOUND_JWT_ISSUER`.
4. Validating the token audience against `INBOUND_JWT_AUDIENCE`.
5. Reading caller roles from `INBOUND_JWT_ROLE_CLAIM`.
6. Deriving caller identity from token claims such as `azp`, `appid`, `oid`, or `sub`.

For Microsoft Entra machine-to-machine usage, the expected model is:

- this orchestration service is an API protected by Microsoft Entra access tokens
- the caller application requests a token for this API audience
- the caller service principal is assigned the required app role on this API app registration
- Entra issues the configured admin role in the JWT claim configured by `INBOUND_JWT_ROLE_CLAIM`

Required inbound Entra setup:

- expose the orchestration app registration as a protected API
- define an application app role such as `Orchestration.Admin`
- configure `INBOUND_JWT_AUDIENCE` to match that API audience or App ID URI
- assign the caller application's service principal to the `Orchestration.Admin` app role
- have the caller obtain an app-only access token for this orchestration API, not for Microsoft Graph

### Inbound authorization

Current authorization model:

- All protected Graph orchestration routes require the caller JWT to contain `INBOUND_JWT_ADMIN_ROLE`.
- The required role is checked after token verification by a dedicated admin guard.
- Caller authorization is derived only from validated JWT claims, not from caller-supplied headers.
- Any caller able to obtain a valid token for this API audience and carrying the configured admin role is allowed to invoke protected orchestration endpoints.

### Outbound Microsoft Graph authentication

The service authenticates to Microsoft Graph with OAuth 2.0 client credentials using:

- `ENTRA_TENANT_ID`
- `ORCHESTRATION_CLIENT_ID`
- `ORCHESTRATION_CLIENT_SECRET`
- `GRAPH_SCOPE=https://graph.microsoft.com/.default`

Outbound Graph auth flow:

1. Acquire an app-only access token using `ClientSecretCredential`.
2. Call Microsoft Graph with application permissions.
3. Send correlation and client request IDs on Graph requests.
4. Retry `429` and transient `5xx` responses using backoff and `Retry-After` when present.

### Outbound Microsoft Graph authorization

Authorization to Graph is determined entirely by the Microsoft Graph application permissions granted to the orchestration app registration and admin-consented in the tenant.

This service uses application permissions only:

- No delegated user tokens
- No interactive user login
- No local RBAC database as the Graph authority substitute

## Request Catalog

Common protected-request headers:

```json
{
  "authorization": "Bearer replace-with-jwt",
  "x-correlation-id": "optional-correlation-id"
}
```

Notes:

- `authorization` is required on all protected routes and must contain a bearer token.
- `x-correlation-id` is optional. The service generates one if omitted.

Common error response structure:

```json
{
  "type": "https://httpstatuses.com/401",
  "title": "Unauthorized",
  "status": 401,
  "code": "unauthorized",
  "detail": "Bearer token validation failed.",
  "instance": "/api/target-app/roles",
  "correlationId": "req-123",
  "metadata": {}
}
```

### `POST /api/guests/invite`

Path parameters:

```json
{}
```

Request body:

```json
{
  "email": "partner.user@example.com",
  "displayName": "Partner User",
  "redirectUrl": "https://real-app.example.com/post-invite",
  "sendInvitationMessage": true,
  "roleValues": ["RealApp.Dispatcher"],
  "idempotencyKey": "guest-onboard-001"
}
```

Success response body:

```json
{
  "operation": "InvitedAndAssigned",
  "entraUserId": "guest-user-object-id",
  "invitationStatus": "PendingAcceptance",
  "assignedRoles": [
    {
      "id": "role-dispatcher",
      "value": "RealApp.Dispatcher",
      "displayName": "RealApp Dispatcher",
      "description": "Dispatch access"
    }
  ],
  "alreadyAssignedRoles": []
}
```

### `POST /api/guests/:entraUserId/redrive`

Path parameters:

```json
{
  "entraUserId": "00000000-0000-0000-0000-000000000000"
}
```

Request body:

```json
{
  "redirectUrl": "https://real-app.example.com/post-invite",
  "sendInvitationMessage": true
}
```

Success response body:

```json
{
  "entraUserId": "guest-user-object-id",
  "email": "partner.user@example.com",
  "externalUserState": "PendingAcceptance",
  "externalUserStateChangeDateTime": "2026-03-08T08:30:00.000Z",
  "invitationStatus": "PendingAcceptance",
  "redrivenAt": "2026-03-08T08:30:00.000Z"
}
```

### `GET /api/guests/by-email/:email`

Path parameters:

```json
{
  "email": "partner.user@example.com"
}
```

Request body:

```json
{}
```

Success response body:

```json
{
  "guest": {
    "id": "guest-user-object-id",
    "displayName": "Partner User",
    "mail": "partner.user@example.com",
    "otherMails": ["partner.user@example.com"],
    "userPrincipalName": "partner.user_example.com#EXT#@contoso.onmicrosoft.com",
    "userType": "Guest",
    "externalUserState": "PendingAcceptance",
    "externalUserStateChangeDateTime": "2026-03-08T08:30:00.000Z",
    "identities": [
      {
        "signInType": "emailAddress",
        "issuer": null,
        "issuerAssignedId": "partner.user@example.com"
      }
    ]
  },
  "invitationStatus": "PendingAcceptance",
  "currentRoleAssignments": [
    {
      "id": "role-dispatcher",
      "value": "RealApp.Dispatcher",
      "displayName": "RealApp Dispatcher",
      "description": "Dispatch access"
    }
  ],
  "localMetadata": {
    "linkage": {
      "externalEmail": "partner.user@example.com",
      "createdAt": "2026-03-08T08:30:00.000Z",
      "updatedAt": "2026-03-08T08:30:00.000Z",
      "lastInvitationSentAt": "2026-03-08T08:30:00.000Z",
      "lastRedriveAt": null
    },
    "cachedRoleGrants": [
      {
        "targetAppObjectId": "22222222-2222-2222-2222-222222222222",
        "targetAppRoleId": "role-dispatcher",
        "targetAppRoleValue": "RealApp.Dispatcher",
        "grantedAt": "2026-03-08T08:30:00.000Z",
        "lastVerifiedAt": "2026-03-08T08:30:00.000Z"
      }
    ]
  }
}
```

### `POST /api/role-assignments/ensure`

Path parameters:

```json
{}
```

Request body:

```json
{
  "entraUserId": "00000000-0000-0000-0000-000000000000",
  "roleValues": ["RealApp.Admin", "RealApp.Dispatcher"]
}
```

Success response body:

```json
{
  "entraUserId": "guest-user-object-id",
  "targetAppObjectId": "22222222-2222-2222-2222-222222222222",
  "addedRoles": [
    {
      "id": "role-admin",
      "value": "RealApp.Admin",
      "displayName": "RealApp Admin",
      "description": "Administrative access"
    }
  ],
  "alreadyAssignedRoles": [
    {
      "id": "role-dispatcher",
      "value": "RealApp.Dispatcher",
      "displayName": "RealApp Dispatcher",
      "description": "Dispatch access"
    }
  ]
}
```

### `GET /api/target-app/roles`

Path parameters:

```json
{}
```

Request body:

```json
{}
```

Success response body:

```json
[
  {
    "id": "role-admin",
    "value": "RealApp.Admin",
    "displayName": "RealApp Admin",
    "description": "Administrative access",
    "allowedMemberTypes": ["User"],
    "isEnabled": true
  },
  {
    "id": "role-dispatcher",
    "value": "RealApp.Dispatcher",
    "displayName": "RealApp Dispatcher",
    "description": "Dispatch access",
    "allowedMemberTypes": ["User"],
    "isEnabled": true
  }
]
```

### `GET /api/health`

Path parameters:

```json
{}
```

Request body:

```json
{}
```

Success response body:

```json
{
  "status": "ok",
  "timestamp": "2026-03-08T08:30:00.000Z"
}
```

### `GET /api/ready`

Path parameters:

```json
{}
```

Request body:

```json
{}
```

Success response body:

```json
{
  "status": "ready",
  "targetAppObjectId": "22222222-2222-2222-2222-222222222222",
  "timestamp": "2026-03-08T08:30:00.000Z"
}
```

## Endpoint Service Flows

The following flows describe what each request does at a service level.

### `POST /api/guests/invite`

```text
validate request body
verify caller JWT signature + issuer + audience
extract caller roles from the configured JWT claim
require the configured admin role
normalize email + roleValues + redirectUrl
check orchestration_requests for same idempotency key
if same key is already pending -> return conflict
if same key exists with different payload -> return conflict
if same key exists and is completed/failed -> mark it pending and continue
read Graph for an existing user by email/identities
if user exists and is not Guest -> fail
if user does not exist -> create Graph invitation
resolve target app roles from Graph using TARGET_ENTERPRISE_APP_OBJECT_ID
read existing user app role assignments from Graph
assign only missing roles in Graph
verify assigned roles are visible in Graph
write operational audit/request records to PostgreSQL
return normalized guest + assignment result
```

### `POST /api/guests/:entraUserId/redrive`

```text
validate path/body
verify caller JWT signature + issuer + audience
extract caller roles from the configured JWT claim
require the configured admin role
track request in orchestration_requests
read guest user from Graph by entraUserId
if user does not exist -> return not found
if user is not Guest -> fail
derive external email from Graph only
call Graph invitation API with invitedUserId + resetRedemption=true
re-read/normalize the updated guest state from Graph
write operational audit/request records to PostgreSQL
return updated redemption state summary
```

### `GET /api/guests/by-email/:email`

```text
validate path parameter
verify caller JWT signature + issuer + audience
extract caller roles from the configured JWT claim
require the configured admin role
read guest from Graph by email/identities
if guest does not exist -> return not found
read current target-app role assignments from Graph
refresh local troubleshooting metadata from Graph-backed values
read local audit/cache metadata from PostgreSQL for troubleshooting only
return Graph-backed guest state + Graph-backed current assignments + local metadata
```

### `POST /api/role-assignments/ensure`

```text
validate request body
verify caller JWT signature + issuer + audience
extract caller roles from the configured JWT claim
require the configured admin role
normalize and deduplicate requested role values
resolve target app role IDs from Graph by role value
read current user app role assignments from Graph
filter assignments to TARGET_ENTERPRISE_APP_OBJECT_ID
compute already assigned roles vs missing roles
assign only missing roles in Graph
verify assignments are visible in Graph
write operational audit/request records to PostgreSQL
return added roles + already assigned roles
```

### `GET /api/target-app/roles`

```text
verify caller JWT signature + issuer + audience
extract caller roles from the configured JWT claim
require the configured admin role
read target service principal from Graph using TARGET_ENTERPRISE_APP_OBJECT_ID
verify the returned appId matches TARGET_APP_CLIENT_ID
extract appRoles from Graph
return normalized target role catalog
```

### `GET /api/health`

```text
return static liveness payload
do not require database or Graph connectivity
```

### `GET /api/ready`

```text
check PostgreSQL connectivity
read target service principal from Graph
verify returned appId matches TARGET_APP_CLIENT_ID
if all checks pass -> return ready
otherwise -> return service unavailable
```

## Example Calls

Invite and assign a role:

```bash
curl -X POST http://localhost:3000/api/guests/invite ^
  -H "content-type: application/json" ^
  -H "authorization: Bearer replace-with-jwt" ^
  -d "{\"email\":\"partner.user@example.com\",\"displayName\":\"Partner User\",\"sendInvitationMessage\":true,\"roleValues\":[\"RealApp.Dispatcher\"],\"idempotencyKey\":\"guest-onboard-001\"}"
```

Redrive an existing guest:

```bash
curl -X POST http://localhost:3000/api/guests/{entraUserId}/redrive ^
  -H "content-type: application/json" ^
  -H "authorization: Bearer replace-with-jwt" ^
  -d "{\"sendInvitationMessage\":true}"
```

Get the target app role catalog:

```bash
curl http://localhost:3000/api/target-app/roles ^
  -H "authorization: Bearer replace-with-jwt"
```

More ready-to-run examples are in [docs/requests.http](/d:/Inteltum/Full/Node/docs/requests.http).

## Architecture Decisions

- Fastify over Express: chosen for stronger plugin boundaries, better built-in logging, and cleaner schema/OpenAPI integration for a backend-only service.
- Graph-first orchestration: every invite or assignment flow reads from Graph first, then writes, then verifies visibility where Graph eventual consistency matters.
- Dynamic role lookup: role IDs are never hardcoded. The service resolves them from the configured target service principal by role `value`.
- Operational database only: PostgreSQL stores idempotency keys, audit events, request state, and cached troubleshooting data. Identity truth remains in Microsoft Entra.
- JWT-based inbound auth: protected routes validate signed bearer tokens against issuer, audience, and JWKS, then authorize callers through a configurable admin role claim.

## Security Notes

- `authorization: Bearer <token>` is required on protected routes.
- Protected Graph orchestration routes require the configured admin role in the validated JWT claim set.
- `x-correlation-id` is optional; the service generates one when absent and returns it in the response headers.
- Caller identity and roles are taken only from validated JWT claims.
- Secrets and tokens are redacted from logs.
- Rate limiting is enabled globally.
- Helmet is enabled. CORS is disabled by default because this service is intended for server-to-server callers, not browser clients.
- If you need stronger transport-level assurance on top of JWT validation, add mTLS or a trusted API gateway in front of the service.

## Useful Commands

```bash
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm test
corepack pnpm build
corepack pnpm openapi:generate
```
