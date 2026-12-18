// Sign-ins (US-1.0.7): the only module that reads or writes `sign_ins`. Kept 12 months; each one
// also moves the account's last activity, which the inactivity purge reads (US-1.0.6).
import { type Database, sql } from 'remix/data-table'

export type SignInMethod = 'link' | 'password'

/** Records a sign-in and the account's last activity; a pending inactivity warning is void. */
export async function recordSignIn(
  db: Database,
  userId: string,
  method: SignInMethod,
): Promise<void> {
  await db.exec(sql`insert into sign_ins (user_id, method) values (${userId}, ${method})`)
  await db.exec(sql`
    update users set last_active_at = now(), inactivity_warned_at = null where id = ${userId}
  `)
}

export interface SignIn {
  at: Date
  method: SignInMethod
}

/** The person's latest sign-ins, newest first. */
export async function listRecentSignIns(
  db: Database,
  userId: string,
  limit = 5,
): Promise<SignIn[]> {
  const result = await db.exec(sql`
    select at, method from sign_ins where user_id = ${userId} order by at desc limit ${limit}
  `)
  return (result.rows ?? []).map((row) => ({
    at: new Date(String(row.at)),
    method: String(row.method) as SignInMethod,
  }))
}

/** Sign-ins kept longer than 12 months are deleted (US-1.0.6). */
export async function deleteOldSignIns(db: Database): Promise<number> {
  const result = await db.exec(sql`
    delete from sign_ins where at < now() - interval '12 months' returning id
  `)
  return result.rows?.length ?? 0
}
