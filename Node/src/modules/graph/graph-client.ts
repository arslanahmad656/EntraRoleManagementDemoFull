export interface GraphRequestOptions {
  body?: unknown;
  consistencyLevel?: 'eventual';
  correlationId: string;
  headers?: Record<string, string>;
  method: 'DELETE' | 'GET' | 'PATCH' | 'POST';
  path: string;
}

export interface GraphClient {
  listAll<T>(options: GraphRequestOptions): Promise<T[]>;
  request<T>(options: GraphRequestOptions): Promise<T>;
}
