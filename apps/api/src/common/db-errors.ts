/** PostgreSQL 오류 (node-postgres). Drizzle 0.45는 쿼리 오류를 DrizzleQueryError로 감싸 `cause`에 둔다 */
export interface PgError {
  code: string;
  constraint?: string;
}

export function pgError(err: unknown): PgError | undefined {
  for (
    let e: unknown = err, depth = 0;
    e && depth < 3;
    e = (e as { cause?: unknown }).cause, depth++
  ) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return e as PgError;
  }
  return undefined;
}

export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';
