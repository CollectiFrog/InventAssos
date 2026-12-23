// What waits for an admin or a moderator, counted for the navigation (US-1.6.4).
import { type Database, sql } from 'remix/data-table'

/** Requests on Administration › Demandes, and reports on Administration › Signalements. */
export interface StaffQueue {
  requests: number
  reports: number
}

/** Counts them as their pages list them, in one query: it runs on every page the staff opens. */
export async function countStaffQueue(db: Database): Promise<StaffQueue> {
  const result = await db.exec(sql`
    select
      (select count(*) from users where status = 'pending')
      + (select count(*) from collectifs where status = 'pending')
      + (select count(*) from collectif_members r
         join users u on u.id = r.user_id and u.status = 'active'
         join collectifs c on c.id = r.collectif_id and c.status = 'active'
         where r.role = 'responsible' and r.status = 'pending') as requests,
      (select count(*) from reports where status = 'open') as reports
  `)
  const row = result.rows?.[0]
  return { requests: Number(row?.requests ?? 0), reports: Number(row?.reports ?? 0) }
}
