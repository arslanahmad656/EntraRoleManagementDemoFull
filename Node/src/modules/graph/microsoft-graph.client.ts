import { randomUUID } from 'node:crypto';

import type { TokenCredential } from '@azure/identity';
import type pino from 'pino';

import {
  GraphAuthError,
  GraphPermissionError,
  UpstreamServiceError
} from '../../shared/errors/errors';
import { sleep } from '../../shared/utils';
import type { GraphClient, GraphRequestOptions } from './graph-client';

const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

export class MicrosoftGraphClient implements GraphClient {
  private readonly baseUrl: string;
  private readonly fetchImplementation: typeof fetch;
  private readonly logger: pino.Logger;
  private readonly maxRetries: number;
  private readonly scope: string;
  private readonly tokenCredential: TokenCredential;

  public constructor(options: {
    baseUrl: string;
    credential: TokenCredential;
    fetchImplementation?: typeof fetch;
    logger: pino.Logger;
    maxRetries?: number;
    scope: string;
  }) {
    this.baseUrl = options.baseUrl;
    this.fetchImplementation = options.fetchImplementation ?? fetch;
    this.logger = options.logger;
    this.maxRetries = options.maxRetries ?? 5;
    this.scope = options.scope;
    this.tokenCredential = options.credential;
  }

  public async request<T>(options: GraphRequestOptions): Promise<T> {
    let attempt = 0;

    while (true) {
      const accessToken = await this.acquireToken();
      const requestUrl = this.resolvePath(options.path);
      const clientRequestId = randomUUID();
      const requestInit: RequestInit = {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'client-request-id': clientRequestId,
          'return-client-request-id': 'true',
          ...(options.consistencyLevel
            ? { ConsistencyLevel: options.consistencyLevel }
            : {}),
          ...(options.headers ?? {})
        },
        method: options.method
      };

      if (options.body !== undefined) {
        requestInit.body = JSON.stringify(options.body);
      }

      const response = await this.fetchImplementation(requestUrl, requestInit);

      const requestId =
        response.headers.get('request-id') ??
        response.headers.get('x-ms-request-id') ??
        response.headers.get('client-request-id');

      this.logger.debug(
        {
          correlationId: options.correlationId,
          graphRequestId: requestId,
          method: options.method,
          path: options.path,
          statusCode: response.status
        },
        'Graph response received'
      );

      if (response.ok) {
        return (await parseResponseBody<T>(response)) as T;
      }

      if (
        RETRYABLE_STATUS_CODES.has(response.status) &&
        attempt < this.maxRetries
      ) {
        attempt += 1;
        await sleep(resolveRetryDelayMilliseconds(response, attempt));
        continue;
      }

      const responseBody =
        await parseResponseBody<Record<string, unknown>>(response);
      const errorCode = extractGraphErrorCode(responseBody);
      const metadata = {
        correlationId: options.correlationId,
        graphErrorCode: errorCode,
        graphRequestId: requestId,
        path: options.path,
        statusCode: response.status
      };

      if (response.status === 401) {
        throw new GraphAuthError(
          'Microsoft Graph rejected the orchestration service credentials.'
        );
      }

      if (response.status === 403) {
        throw new GraphPermissionError(
          `Microsoft Graph denied access to ${options.path}${errorCode ? ` (${errorCode})` : ''}.`
        );
      }

      throw new UpstreamServiceError(
        `Microsoft Graph request failed for ${options.path}.`,
        metadata
      );
    }
  }

  public async listAll<T>(options: GraphRequestOptions): Promise<T[]> {
    const values: T[] = [];
    let nextPath: string | undefined = options.path;

    while (nextPath) {
      const response: {
        '@odata.nextLink'?: string;
        value?: T[];
      } = await this.request({
        ...options,
        path: nextPath
      });

      values.push(...(response.value ?? []));
      nextPath = response['@odata.nextLink'];
    }

    return values;
  }

  private async acquireToken(): Promise<string> {
    const token = await this.tokenCredential.getToken(this.scope);

    if (!token?.token) {
      throw new GraphAuthError();
    }

    return token.token;
  }

  private resolvePath(path: string): string {
    if (path.startsWith('https://')) {
      return path;
    }

    return `${this.baseUrl}${path}`;
  }
}

async function parseResponseBody<T>(
  response: Response
): Promise<T | undefined> {
  const text = await response.text();

  if (text.length === 0) {
    return undefined;
  }

  return JSON.parse(text) as T;
}

function resolveRetryDelayMilliseconds(
  response: Response,
  attempt: number
): number {
  const retryAfterSeconds = response.headers.get('Retry-After');
  const retryAfterMilliseconds = response.headers.get('x-ms-retry-after-ms');

  if (retryAfterMilliseconds) {
    return Number.parseInt(retryAfterMilliseconds, 10);
  }

  if (retryAfterSeconds) {
    const parsedSeconds = Number.parseInt(retryAfterSeconds, 10);

    if (Number.isFinite(parsedSeconds)) {
      return parsedSeconds * 1000;
    }
  }

  return Math.min(250 * 2 ** (attempt - 1), 5_000);
}

function extractGraphErrorCode(
  payload: Record<string, unknown> | undefined
): string | undefined {
  if (!payload || typeof payload.error !== 'object' || payload.error === null) {
    return undefined;
  }

  const errorCode = (payload.error as Record<string, unknown>).code;
  return typeof errorCode === 'string' ? errorCode : undefined;
}
