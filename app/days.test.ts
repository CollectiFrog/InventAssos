import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import {
  addDays,
  addMonths,
  dayCount,
  formatDays,
  mondayOf,
  monthOf,
  parseDay,
  today,
} from './days.ts'

describe('calendar days (US-1.4)', () => {
  it('reads real days only', () => {
    assert.equal(parseDay('2027-04-10'), '2027-04-10')
    for (const bad of ['2027-02-30', '2027-4-1', '1999-01-01', "2027-04-10'--", '', null]) {
      assert.equal(parseDay(bad), null, String(bad))
    }
  })

  it('takes the current day in France, not in UTC', () => {
    assert.equal(today(new Date('2027-04-09T22:30:00Z')), '2027-04-10')
  })

  it('counts across a clock change and a month end', () => {
    assert.equal(addDays('2027-03-27', 2), '2027-03-29')
    assert.equal(dayCount('2027-03-27', '2027-03-29'), 3)
    assert.equal(mondayOf('2027-04-11'), '2027-04-05')
    assert.equal(mondayOf('2027-04-05'), '2027-04-05')
  })

  it('goes from month to month, whatever their length', () => {
    assert.equal(monthOf('2027-04-10'), '2027-04-01')
    assert.equal(addMonths('2027-01-31', 1), '2027-02-01')
    assert.equal(addMonths('2027-01-31', -1), '2026-12-01')
  })

  it('writes a period without repeating itself', () => {
    assert.equal(formatDays('2027-04-10', '2027-04-10'), '10 avril 2027')
    assert.equal(formatDays('2027-04-10', '2027-04-12'), '10 au 12 avril 2027')
    assert.equal(formatDays('2027-04-30', '2027-05-02'), '30 avril au 2 mai 2027')
    assert.equal(formatDays('2027-12-31', '2028-01-01'), '31 décembre 2027 au 1 janvier 2028')
  })
})
