// Shared API kernel: shapes every domain uses. Domain types live in src/features/<domain>/types.ts.
// Source: jadeway-backend/docs/plan/api-contract.md (items 2-4: errors, money, pagination).

/** Whole-VND amount as a decimal string. Never a float. */
export type Money = string;
/** Opaque resource id (the backend promises UUID strings; the app never parses it). */
export type Id = string;
/** ISO-8601 timestamp string. */
export type IsoDateTime = string;

/** One page of a list endpoint. `summary` is sent by the wallet transaction list only. */
export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  summary?: { totalIn: Money; totalOut: Money };
}

/** RFC 7807 error body, with `fieldErrors` for validation failures. */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  fieldErrors?: { field: string; message: string }[];
}

/** The access/refresh pair the session store keeps. */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number;
}
