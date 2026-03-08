import type { preHandlerHookHandler } from 'fastify';

import type { AppConfig } from '../../config/env';
import { ForbiddenError } from '../../shared/errors/errors';

export function requireInternalAdmin(
  config: Pick<AppConfig, 'INBOUND_JWT_ADMIN_ROLE'>
): preHandlerHookHandler {
  return async (request) => {
    if (!request.authContext?.roles.includes(config.INBOUND_JWT_ADMIN_ROLE)) {
      throw new ForbiddenError(
        `This operation requires the ${config.INBOUND_JWT_ADMIN_ROLE} role.`
      );
    }
  };
}
