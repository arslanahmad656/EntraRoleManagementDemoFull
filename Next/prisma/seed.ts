import "dotenv/config";

import {
  AuditSeverity,
  DispatchJobStatus,
  DriverStatus,
  OrderStatus,
  Prisma,
  UserStatus,
} from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL must be set before the seed script can connect.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const tenantId = process.env.REALAPP_TOKEN_TENANT_ID ?? "demo-tenant";

async function main() {
  await prisma.auditEvent.deleteMany();
  await prisma.orderNote.deleteMany();
  await prisma.dispatchJob.deleteMany();
  await prisma.order.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.driver.deleteMany();
  await prisma.userRoleSnapshot.deleteMany();
  await prisma.user.deleteMany();

  const adminUser = await prisma.user.create({
    data: {
      email: "admin.ops@example.com",
      preferredUsername: "admin.ops@example.com",
      displayName: "Amina Rahman",
      entraTenantId: tenantId,
      entraObjectId: "11111111-1111-1111-1111-111111111111",
      status: UserStatus.Active,
      activatedAt: new Date(),
      lastLoginAt: new Date(),
    },
  });

  const dispatchManager = await prisma.user.create({
    data: {
      email: "dispatch.manager@example.com",
      preferredUsername: "dispatch.manager@example.com",
      displayName: "Daniel Brooks",
      entraTenantId: tenantId,
      entraObjectId: "22222222-2222-2222-2222-222222222222",
      status: UserStatus.Active,
      activatedAt: new Date(),
      lastLoginAt: new Date(),
    },
  });

  const pendingGuest = await prisma.user.create({
    data: {
      email: "partner.dispatch@example.com",
      preferredUsername: "partner.dispatch@example.com",
      displayName: "Partner Dispatcher",
      entraTenantId: tenantId,
      entraObjectId: "33333333-3333-3333-3333-333333333333",
      status: UserStatus.PendingActivation,
      invitedAt: new Date(),
    },
  });

  await prisma.userRoleSnapshot.createMany({
    data: [
      {
        userId: adminUser.id,
        roles: ["RealApp.Admin", "RealApp.Operations"],
      },
      {
        userId: dispatchManager.id,
        roles: ["RealApp.Operations", "RealApp.Dispatcher"],
      },
      {
        userId: pendingGuest.id,
        roles: ["RealApp.Dispatcher"],
      },
    ],
  });

  const customers = await prisma.customer.createManyAndReturn({
    data: [
      {
        name: "Northwind Retail",
        accountCode: "NR-1020",
        contactEmail: "ops@northwindretail.example",
        phone: "+1-555-0101",
        city: "Chicago",
        region: "Midwest",
      },
      {
        name: "Blue Harbor Foods",
        accountCode: "BH-2241",
        contactEmail: "logistics@blueharbor.example",
        phone: "+1-555-0122",
        city: "Seattle",
        region: "Northwest",
      },
      {
        name: "Acorn Medical Supply",
        accountCode: "AM-3308",
        contactEmail: "supplychain@acornmedical.example",
        phone: "+1-555-0190",
        city: "Dallas",
        region: "South",
      },
    ],
  });

  const drivers = await prisma.driver.createManyAndReturn({
    data: [
      {
        driverCode: "DRV-101",
        name: "Marcus Hale",
        phone: "+1-555-0201",
        vehicleNumber: "TX-4821",
        status: DriverStatus.Assigned,
        currentRegion: "South",
      },
      {
        driverCode: "DRV-205",
        name: "Lena Ortiz",
        phone: "+1-555-0205",
        vehicleNumber: "WA-9383",
        status: DriverStatus.Available,
        currentRegion: "Northwest",
      },
      {
        driverCode: "DRV-309",
        name: "Chris Morgan",
        phone: "+1-555-0209",
        vehicleNumber: "IL-1128",
        status: DriverStatus.Assigned,
        currentRegion: "Midwest",
      },
    ],
  });

  const now = Date.now();
  const [northwind, blueHarbor, acorn] = customers;
  const [marcus, lena, chris] = drivers;

  const orders = await prisma.order.createManyAndReturn({
    data: [
      {
        orderNumber: "ORD-2026-001",
        customerId: northwind.id,
        status: OrderStatus.ReadyForDispatch,
        priority: 1,
        originCity: "Chicago",
        destinationCity: "Detroit",
        scheduledDispatchAt: new Date(now + 2 * 60 * 60 * 1000),
        promisedDeliveryAt: new Date(now + 10 * 60 * 60 * 1000),
        totalAmount: new Prisma.Decimal("14250.00"),
      },
      {
        orderNumber: "ORD-2026-002",
        customerId: blueHarbor.id,
        status: OrderStatus.InTransit,
        priority: 2,
        originCity: "Seattle",
        destinationCity: "Portland",
        scheduledDispatchAt: new Date(now - 4 * 60 * 60 * 1000),
        promisedDeliveryAt: new Date(now + 5 * 60 * 60 * 1000),
        totalAmount: new Prisma.Decimal("8250.00"),
      },
      {
        orderNumber: "ORD-2026-003",
        customerId: acorn.id,
        status: OrderStatus.Confirmed,
        priority: 1,
        originCity: "Dallas",
        destinationCity: "Austin",
        scheduledDispatchAt: new Date(now + 6 * 60 * 60 * 1000),
        promisedDeliveryAt: new Date(now + 12 * 60 * 60 * 1000),
        totalAmount: new Prisma.Decimal("19680.50"),
      },
      {
        orderNumber: "ORD-2026-004",
        customerId: northwind.id,
        status: OrderStatus.Delivered,
        priority: 3,
        originCity: "Chicago",
        destinationCity: "Milwaukee",
        scheduledDispatchAt: new Date(now - 26 * 60 * 60 * 1000),
        promisedDeliveryAt: new Date(now - 18 * 60 * 60 * 1000),
        totalAmount: new Prisma.Decimal("4380.00"),
      },
    ],
  });

  const [orderOne, orderTwo, orderThree, orderFour] = orders;

  await prisma.dispatchJob.createMany({
    data: [
      {
        jobNumber: "DSP-2026-101",
        orderId: orderOne.id,
        driverId: chris.id,
        status: DispatchJobStatus.Assigned,
        plannedDepartureAt: new Date(now + 90 * 60 * 1000),
        etaAt: new Date(now + 7 * 60 * 60 * 1000),
        lastCheckpoint: "Dock 4 pre-load",
      },
      {
        jobNumber: "DSP-2026-102",
        orderId: orderTwo.id,
        driverId: lena.id,
        status: DispatchJobStatus.InTransit,
        plannedDepartureAt: new Date(now - 5 * 60 * 60 * 1000),
        actualDepartureAt: new Date(now - 4 * 60 * 60 * 1000),
        etaAt: new Date(now + 2 * 60 * 60 * 1000),
        lastCheckpoint: "I-5 southbound mile 112",
      },
      {
        jobNumber: "DSP-2026-103",
        orderId: orderThree.id,
        driverId: marcus.id,
        status: DispatchJobStatus.Queued,
        plannedDepartureAt: new Date(now + 5 * 60 * 60 * 1000),
        etaAt: new Date(now + 9 * 60 * 60 * 1000),
        lastCheckpoint: "Awaiting dock assignment",
      },
      {
        jobNumber: "DSP-2026-104",
        orderId: orderFour.id,
        driverId: chris.id,
        status: DispatchJobStatus.Delivered,
        plannedDepartureAt: new Date(now - 24 * 60 * 60 * 1000),
        actualDepartureAt: new Date(now - 23 * 60 * 60 * 1000),
        etaAt: new Date(now - 19 * 60 * 60 * 1000),
        completedAt: new Date(now - 18 * 60 * 60 * 1000),
        lastCheckpoint: "Delivered at consignee dock",
      },
    ],
  });

  await prisma.orderNote.createMany({
    data: [
      {
        orderId: orderOne.id,
        authorUserId: adminUser.id,
        body: "Customer escalated priority after retail launch moved forward.",
      },
      {
        orderId: orderTwo.id,
        authorUserId: dispatchManager.id,
        body: "Driver reported light traffic and no cold-chain exceptions.",
      },
      {
        orderId: orderThree.id,
        authorUserId: adminUser.id,
        body: "Onboarding external warehouse dispatcher once partner invite is accepted.",
      },
    ],
  });

  await prisma.auditEvent.createMany({
    data: [
      {
        actorUserId: adminUser.id,
        actorEmail: adminUser.email,
        action: "USER_SEEDED",
        entityType: "User",
        entityId: pendingGuest.id,
        summary: "Seeded a pending partner dispatcher for onboarding demo.",
        severity: AuditSeverity.Info,
        metadata: { localStatus: UserStatus.PendingActivation },
      },
      {
        actorUserId: dispatchManager.id,
        actorEmail: dispatchManager.email,
        action: "DISPATCH_UPDATED",
        entityType: "DispatchJob",
        entityId: orderTwo.id,
        summary: "Dispatch board seeded with in-transit job for dashboard KPI demo.",
        severity: AuditSeverity.Info,
        metadata: { dispatchStatus: DispatchJobStatus.InTransit },
      },
      {
        actorUserId: adminUser.id,
        actorEmail: adminUser.email,
        action: "ORDER_PRIORITY_ESCALATED",
        entityType: "Order",
        entityId: orderOne.id,
        summary: "Order was marked urgent for same-day replenishment.",
        severity: AuditSeverity.Warning,
        metadata: { orderNumber: orderOne.orderNumber, priority: 1 },
      },
    ],
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
