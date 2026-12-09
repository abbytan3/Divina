// Server only. Imported only by the route handler in app/api/passage/.

export type PassageErrorCode = "not_configured" | "upstream_failed";

/**
 * The only error the passage code throws. It carries a fixed code and never
 * upstream text, URLs or keys, so nothing secret can reach a response or log.
 */
export class PassageError extends Error {
  readonly code: PassageErrorCode;

  constructor(code: PassageErrorCode) {
    super(code);
    this.name = "PassageError";
    this.code = code;
  }
}
