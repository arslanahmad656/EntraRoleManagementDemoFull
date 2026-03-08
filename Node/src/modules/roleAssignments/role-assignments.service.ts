import type { AppConfig } from '../../config/env';
import { RoleAssignmentFailedError } from '../../shared/errors/errors';
import { sleep, uniqueStrings } from '../../shared/utils';
import type { AuditService } from '../audit/audit.service';
import type { GraphDirectoryAdapter } from '../graph/graph.types';
import type { RoleSummary } from '../guests/guests.types';
import type { AppRoleGrantRepository } from './app-role-grant.repository';
import type {
  EnsureRoleAssignmentsRequest,
  EnsureRoleAssignmentsResponse
} from './role-assignments.types';
import type { TargetApplicationsService } from '../targetApplications/target-applications.service';

export class RoleAssignmentsService {
  public constructor(
    private readonly appRoleGrantRepository: AppRoleGrantRepository,
    private readonly auditService: AuditService,
    private readonly config: AppConfig,
    private readonly graphDirectory: GraphDirectoryAdapter,
    private readonly targetApplicationsService: TargetApplicationsService
  ) {}

  public async ensureAssignments(
    input: EnsureRoleAssignmentsRequest & {
      correlationId: string;
      requestedBy: string;
    }
  ): Promise<EnsureRoleAssignmentsResponse> {
    const roleValues = uniqueStrings(input.roleValues);

    if (roleValues.length === 0) {
      return {
        addedRoles: [],
        alreadyAssignedRoles: [],
        entraUserId: input.entraUserId,
        targetAppObjectId: this.config.TARGET_ENTERPRISE_APP_OBJECT_ID
      };
    }

    const resolvedRoles =
      await this.targetApplicationsService.resolveRoleValues(
        roleValues,
        input.correlationId
      );
    const existingAssignments =
      await this.graphDirectory.listUserAppRoleAssignments(
        input.entraUserId,
        input.correlationId
      );
    const relevantAssignments = existingAssignments.filter(
      (assignment) =>
        assignment.resourceId === this.config.TARGET_ENTERPRISE_APP_OBJECT_ID
    );
    const assignedRoleIds = new Set(
      relevantAssignments.map((assignment) => assignment.appRoleId)
    );
    const alreadyAssignedRoles = resolvedRoles.filter((role) =>
      assignedRoleIds.has(role.id)
    );
    const rolesToAssign = resolvedRoles.filter(
      (role) => !assignedRoleIds.has(role.id)
    );
    const addedRoles: RoleSummary[] = [];
    const concurrentExistingRoles: RoleSummary[] = [];

    for (const role of rolesToAssign) {
      try {
        await this.graphDirectory.assignUserAppRole(
          {
            appRoleId: role.id,
            resourceId: this.config.TARGET_ENTERPRISE_APP_OBJECT_ID,
            userId: input.entraUserId
          },
          input.correlationId
        );

        addedRoles.push(toRoleSummary(role));
      } catch {
        const refreshedAssignments =
          await this.graphDirectory.listUserAppRoleAssignments(
            input.entraUserId,
            input.correlationId
          );
        const assignmentExists = refreshedAssignments.some(
          (assignment) =>
            assignment.resourceId ===
              this.config.TARGET_ENTERPRISE_APP_OBJECT_ID &&
            assignment.appRoleId === role.id
        );

        if (assignmentExists) {
          concurrentExistingRoles.push(toRoleSummary(role));
          continue;
        }

        throw new RoleAssignmentFailedError(
          `Failed to assign role ${role.value} to user ${input.entraUserId}.`,
          {
            entraUserId: input.entraUserId,
            roleValue: role.value
          }
        );
      }
    }

    if (addedRoles.length > 0) {
      await this.verifyAssignmentsVisible(
        input.entraUserId,
        addedRoles.map((role) => role.id),
        input.correlationId
      );
    }

    const now = new Date();
    await this.appRoleGrantRepository.upsertMany(
      [...resolvedRoles].map((role) => ({
        entraUserId: input.entraUserId,
        grantedAt: now,
        lastVerifiedAt: now,
        targetAppObjectId: this.config.TARGET_ENTERPRISE_APP_OBJECT_ID,
        targetAppRoleId: role.id,
        targetAppRoleValue: role.value
      }))
    );

    const existingRoleSummaries = [
      ...alreadyAssignedRoles,
      ...concurrentExistingRoles
    ].map(toRoleSummary);

    await this.auditService.record({
      correlationId: input.correlationId,
      eventType: 'role.assignments_ensured',
      payloadJson: {
        addedRoleValues: addedRoles.map((role) => role.value),
        alreadyAssignedRoleValues: existingRoleSummaries.map(
          (role) => role.value
        ),
        entraUserId: input.entraUserId,
        requestedBy: input.requestedBy,
        targetAppObjectId: this.config.TARGET_ENTERPRISE_APP_OBJECT_ID
      },
      severity: 'info'
    });

    return {
      addedRoles,
      alreadyAssignedRoles: existingRoleSummaries,
      entraUserId: input.entraUserId,
      targetAppObjectId: this.config.TARGET_ENTERPRISE_APP_OBJECT_ID
    };
  }

  public async listCurrentAssignments(
    entraUserId: string,
    correlationId: string
  ): Promise<RoleSummary[]> {
    const [roleCatalog, assignments] = await Promise.all([
      this.targetApplicationsService.getRoleCatalog(correlationId),
      this.graphDirectory.listUserAppRoleAssignments(entraUserId, correlationId)
    ]);

    const roleMap = new Map(roleCatalog.map((role) => [role.id, role]));

    return assignments
      .filter(
        (assignment) =>
          assignment.resourceId === this.config.TARGET_ENTERPRISE_APP_OBJECT_ID
      )
      .map((assignment) => roleMap.get(assignment.appRoleId))
      .filter((role): role is NonNullable<typeof role> => Boolean(role))
      .map(toRoleSummary)
      .sort((left, right) => left.value.localeCompare(right.value));
  }

  private async verifyAssignmentsVisible(
    entraUserId: string,
    expectedRoleIds: string[],
    correlationId: string
  ): Promise<void> {
    const expectedRoleIdSet = new Set(expectedRoleIds);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const assignments = await this.graphDirectory.listUserAppRoleAssignments(
        entraUserId,
        correlationId
      );
      const visibleRoleIds = new Set(
        assignments
          .filter(
            (assignment) =>
              assignment.resourceId ===
              this.config.TARGET_ENTERPRISE_APP_OBJECT_ID
          )
          .map((assignment) => assignment.appRoleId)
      );

      const allVisible = [...expectedRoleIdSet].every((roleId) =>
        visibleRoleIds.has(roleId)
      );

      if (allVisible) {
        return;
      }

      await sleep(250 * 2 ** attempt);
    }

    throw new RoleAssignmentFailedError(
      'Graph did not surface the assigned roles within the verification window.',
      {
        entraUserId,
        expectedRoleIds
      }
    );
  }
}

function toRoleSummary(role: {
  description?: string | null;
  displayName?: string | null;
  id: string;
  value: string;
}): RoleSummary {
  return {
    description: role.description ?? null,
    displayName: role.displayName ?? null,
    id: role.id,
    value: role.value
  };
}
