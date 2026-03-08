CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
    CREATE TYPE "OperationStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "OperationType" AS ENUM ('INVITE_GUEST', 'REDRIVE_GUEST', 'ENSURE_ROLE_ASSIGNMENTS');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "orchestration_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "idempotency_key" TEXT,
    "operation_type" "OperationType" NOT NULL,
    "requested_by" TEXT NOT NULL,
    "payload_json" JSONB NOT NULL,
    "status" "OperationStatus" NOT NULL,
    "result_json" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "orchestration_requests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "orchestration_requests_idempotency_operation_key"
ON "orchestration_requests" ("idempotency_key", "operation_type");

CREATE TABLE IF NOT EXISTS "guest_linkages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "external_email" TEXT NOT NULL,
    "entra_user_id" TEXT NOT NULL,
    "invited_user_email" TEXT,
    "user_type" TEXT,
    "external_user_state" TEXT,
    "external_user_state_change_date_time" TIMESTAMPTZ(6),
    "last_invitation_sent_at" TIMESTAMPTZ(6),
    "last_redrive_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "guest_linkages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "guest_linkages_external_email_key" ON "guest_linkages" ("external_email");
CREATE UNIQUE INDEX IF NOT EXISTS "guest_linkages_entra_user_id_key" ON "guest_linkages" ("entra_user_id");

CREATE TABLE IF NOT EXISTS "app_role_grants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "entra_user_id" TEXT NOT NULL,
    "target_app_object_id" TEXT NOT NULL,
    "target_app_role_id" TEXT NOT NULL,
    "target_app_role_value" TEXT NOT NULL,
    "granted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_verified_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "app_role_grants_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "app_role_grants_user_object_role_key"
ON "app_role_grants" ("entra_user_id", "target_app_object_id", "target_app_role_id");

CREATE TABLE IF NOT EXISTS "audit_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "correlation_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "payload_json" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);
