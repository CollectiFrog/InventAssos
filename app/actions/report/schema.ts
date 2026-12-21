// What a report form accepts (US-1.0.8), for the member's form and the public one.

import * as s from 'remix/data-schema'
import * as f from 'remix/data-schema/form-data'

import { type ReportReason, reportLimits, reportReasons } from '../../data/reports.ts'
import { optionalText, requiredText } from '../../validation.ts'

const reason = s
  .defaulted(s.string(), '')
  .refine((value) => reportReasons.some((one) => one === value), 'Choisissez une raison.')
  .transform((value) => value as ReportReason)

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** An optional e-mail address, to answer a public report. */
const optionalEmail = optionalText(reportLimits.contact)
  .refine((value) => value === null || emailPattern.test(value), 'Adresse e-mail invalide.')
  .transform((value) => value?.toLowerCase() ?? null)

export const memberReportSchema = f.object({
  reason: f.field(reason),
  note: f.field(optionalText(reportLimits.note)),
})

export const publicReportSchema = f.object({
  page: f.field(requiredText(reportLimits.page)),
  reason: f.field(reason),
  note: f.field(optionalText(reportLimits.note)),
  contact: f.field(optionalEmail),
})
