import type { AppConfig } from '../../config/env';
import {
  ConfigurationError,
  RoleNotFoundError
} from '../../shared/errors/errors';
import { uniqueStrings } from '../../shared/utils';
import type { GraphDirectoryAdapter } from '../graph/graph.types';
import type { TargetApplicationRole } from './target-applications.types';

export class TargetApplicationsService {
  public constructor(
    private readonly config: AppConfig,
    private readonly graphDirectory: GraphDirectoryAdapter
  ) {}

  public async getRoleCatalog(
    correlationId: string
  ): Promise<TargetApplicationRole[]> {
    const servicePrincipal =
      await this.getTargetServicePrincipal(correlationId);

    return servicePrincipal.appRoles.map((role) => ({
      allowedMemberTypes: role.allowedMemberTypes,
      description: role.description ?? null,
      displayName: role.displayName ?? null,
      id: role.id,
      isEnabled: role.isEnabled,
      value: role.value ?? ''
    }));
  }

  public async resolveRoleValues(
    roleValues: string[],
    correlationId: string
  ): Promise<TargetApplicationRole[]> {
    const uniqueRoleValues = uniqueStrings(roleValues);

    if (uniqueRoleValues.length === 0) {
      return [];
    }

    const roleCatalog = await this.getRoleCatalog(correlationId);
    const assignableRoles = roleCatalog.filter(
      (role) =>
        role.isEnabled &&
        role.value.length > 0 &&
        role.allowedMemberTypes.includes('User')
    );
    const roleMap = new Map(assignableRoles.map((role) => [role.value, role]));
    const missingRoleValues = uniqueRoleValues.filter(
      (value) => !roleMap.has(value)
    );

    if (missingRoleValues.length > 0) {
      throw new RoleNotFoundError(
        'One or more requested role values were not found on the target application.',
        {
          missingRoleValues,
          targetAppClientId: this.config.TARGET_APP_CLIENT_ID,
          targetEnterpriseAppObjectId:
            this.config.TARGET_ENTERPRISE_APP_OBJECT_ID
        }
      );
    }

    return uniqueRoleValues.map(
      (value) => roleMap.get(value) as TargetApplicationRole
    );
  }

  public async verifyTargetConfiguration(correlationId: string): Promise<void> {
    await this.getTargetServicePrincipal(correlationId);
  }

  private async getTargetServicePrincipal(correlationId: string) {
    const servicePrincipal = await this.graphDirectory.getServicePrincipalById(
      this.config.TARGET_ENTERPRISE_APP_OBJECT_ID,
      correlationId
    );

    if (servicePrincipal.appId !== this.config.TARGET_APP_CLIENT_ID) {
      throw new ConfigurationError(
        `TARGET_ENTERPRISE_APP_OBJECT_ID resolved to appId ${servicePrincipal.appId}, expected ${this.config.TARGET_APP_CLIENT_ID}.`,
        {
          actualAppId: servicePrincipal.appId,
          expectedAppId: this.config.TARGET_APP_CLIENT_ID,
          targetEnterpriseAppObjectId:
            this.config.TARGET_ENTERPRISE_APP_OBJECT_ID
        }
      );
    }

    return servicePrincipal;
  }
}
