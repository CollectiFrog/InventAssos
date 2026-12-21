import { rawSql, type SqlStatement } from 'remix/data-table'

/**
 * Binds a whole array as one PostgreSQL array parameter, for `any(…::uuid[])` and `unnest(…)`.
 * On its own, `sql` expands an array into a list `(a, b)` and refuses an empty one.
 */
export function sqlArray(values: readonly unknown[]): SqlStatement {
  return rawSql('?', [values])
}
