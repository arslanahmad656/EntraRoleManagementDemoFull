import { DomainError } from './domain-error';

export class ValidationError extends DomainError {
  public constructor(message: string, metadata?: Record<string, unknown>) {
    super({
      code: 'validation_error',
      detail: message,
      message,
      metadata,
      statusCode: 400,
      title: 'Validation Error'
    });
  }
}

export class UnauthorizedError extends DomainError {
  public constructor(message = 'Request authentication failed.') {
    super({
      code: 'unauthorized',
      detail: message,
      message,
      statusCode: 401,
      title: 'Unauthorized'
    });
  }
}

export class ForbiddenError extends DomainError {
  public constructor(
    message = 'The caller is not allowed to perform this operation.'
  ) {
    super({
      code: 'forbidden',
      detail: message,
      message,
      statusCode: 403,
      title: 'Forbidden'
    });
  }
}

export class NotFoundError extends DomainError {
  public constructor(message: string, metadata?: Record<string, unknown>) {
    super({
      code: 'not_found',
      detail: message,
      message,
      metadata,
      statusCode: 404,
      title: 'Not Found'
    });
  }
}

export class ConflictError extends DomainError {
  public constructor(message: string, metadata?: Record<string, unknown>) {
    super({
      code: 'conflict',
      detail: message,
      message,
      metadata,
      statusCode: 409,
      title: 'Conflict'
    });
  }
}

export class ConfigurationError extends DomainError {
  public constructor(message: string, metadata?: Record<string, unknown>) {
    super({
      code: 'configuration_error',
      detail: message,
      message,
      metadata,
      statusCode: 500,
      title: 'Configuration Error'
    });
  }
}

export class GraphAuthError extends DomainError {
  public constructor(
    message = 'The service could not authenticate to Microsoft Graph.'
  ) {
    super({
      code: 'graph_auth_error',
      detail: message,
      message,
      statusCode: 502,
      title: 'Graph Authentication Failed'
    });
  }
}

export class GraphPermissionError extends DomainError {
  public constructor(
    message = 'The service principal lacks one or more required Microsoft Graph application permissions.'
  ) {
    super({
      code: 'graph_permission_error',
      detail: message,
      message,
      statusCode: 502,
      title: 'Graph Permission Error'
    });
  }
}

export class UpstreamServiceError extends DomainError {
  public constructor(message: string, metadata?: Record<string, unknown>) {
    super({
      code: 'upstream_service_error',
      detail: message,
      message,
      metadata,
      statusCode: 502,
      title: 'Upstream Service Error'
    });
  }
}

export class GuestAlreadyExistsError extends DomainError {
  public constructor(message: string) {
    super({
      code: 'guest_already_exists',
      detail: message,
      message,
      statusCode: 409,
      title: 'Guest Already Exists'
    });
  }
}

export class RoleNotFoundError extends DomainError {
  public constructor(message: string, metadata?: Record<string, unknown>) {
    super({
      code: 'role_not_found',
      detail: message,
      message,
      metadata,
      statusCode: 404,
      title: 'Role Not Found'
    });
  }
}

export class RoleAssignmentFailedError extends DomainError {
  public constructor(message: string, metadata?: Record<string, unknown>) {
    super({
      code: 'role_assignment_failed',
      detail: message,
      message,
      metadata,
      statusCode: 502,
      title: 'Role Assignment Failed'
    });
  }
}

export class RedemptionResetFailedError extends DomainError {
  public constructor(message: string, metadata?: Record<string, unknown>) {
    super({
      code: 'redemption_reset_failed',
      detail: message,
      message,
      metadata,
      statusCode: 502,
      title: 'Redemption Reset Failed'
    });
  }
}

export class ServiceUnavailableError extends DomainError {
  public constructor(message: string, metadata?: Record<string, unknown>) {
    super({
      code: 'service_unavailable',
      detail: message,
      message,
      metadata,
      statusCode: 503,
      title: 'Service Unavailable'
    });
  }
}
