export interface ProblemDetailsMetadata {
  [key: string]: unknown;
}

export class DomainError extends Error {
  public readonly code: string;
  public readonly detail?: string;
  public readonly metadata?: ProblemDetailsMetadata;
  public readonly statusCode: number;
  public readonly title: string;
  public readonly type: string;

  public constructor(options: {
    code: string;
    detail?: string;
    message: string;
    metadata?: ProblemDetailsMetadata;
    statusCode: number;
    title: string;
    type?: string;
  }) {
    super(options.message);
    this.code = options.code;
    this.detail = options.detail;
    this.metadata = options.metadata;
    this.name = this.constructor.name;
    this.statusCode = options.statusCode;
    this.title = options.title;
    this.type =
      options.type ?? `https://httpstatuses.com/${options.statusCode}`;
  }
}
