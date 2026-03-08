import type pino from 'pino';

import { asError } from '../../shared/utils';
import type {
  AuditRepository,
  CreateAuditEventInput
} from './audit.repository';

export class AuditService {
  public constructor(
    private readonly repository: AuditRepository,
    private readonly logger: pino.Logger
  ) {}

  public async record(event: CreateAuditEventInput): Promise<void> {
    try {
      await this.repository.create(event);
    } catch (error) {
      this.logger.error(
        {
          correlationId: event.correlationId,
          err: asError(error),
          eventType: event.eventType
        },
        'Failed to persist audit event'
      );
      throw error;
    }

    this.logger[event.severity](
      {
        correlationId: event.correlationId,
        eventType: event.eventType,
        payload: event.payloadJson
      },
      'Audit event recorded'
    );
  }
}
