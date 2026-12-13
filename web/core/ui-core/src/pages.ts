/** Localized by the host. A username may be an email address, an account name or a staff ID. */
export interface LoginPageCopy {
  readonly brand: string;
  readonly heading: string;
  readonly description: string;
  readonly username: string;
  readonly password: string;
  readonly signIn: string;
  readonly busy: string;
  readonly showPassword: string;
  readonly hidePassword: string;
  readonly required: string;
  /** Supply only when password recovery is supported. */
  readonly reset?: string;
}

/** Transient input for the application's authentication handler. Never persist, log or echo these values. */
export interface LoginCredentials {
  readonly username: string;
  readonly password: string;
}

export type CourtesyStatus = 403 | 404 | 500 | 503 | 'offline';

/** Recovery actions are commands to the application, never destinations inferred from an error. */
export interface CourtesyPageCopy {
  readonly brand: string;
  readonly heading: string;
  readonly description: string;
  readonly action?: string;
  readonly secondaryAction?: string;
  /** Optional localized label in place of a numeric HTTP status. */
  readonly offline?: string;
}
