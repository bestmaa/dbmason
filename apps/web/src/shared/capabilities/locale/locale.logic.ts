import type { Locale, LocaleText } from './locale.types'
import { shellHindi } from '../locale-shell/localeShell.logic'
import { identityHindi } from '../locale-identity/localeIdentity.logic'
import { messages as permissionText } from '../locale-permissions/localePermissions.logic'
import { messages as grantText } from '../locale-grants/localeGrants.logic'
import { messages as diagnosticText } from '../locale-diagnostics/localeDiagnostics.logic'
import { messages as evidenceText } from '../locale-evidence/localeEvidence.logic'
import { readerHindi1 } from '../locale-browsing/localeBrowsing.logic'
import { readerHindi2 } from '../locale-records/localeRecords.logic'
import { readerHindi3 } from '../locale-reports/localeReports.logic'
import { readerHindi4 } from '../locale-queries/localeQueries.logic'
import { readerHindi5 } from '../locale-read-outcomes/localeReadOutcomes.logic'

const hindi: Record<string, string> = {
  ...identityHindi,
  ...permissionText,
  ...grantText,
  ...diagnosticText,
  ...evidenceText,
  ...readerHindi1,
  ...readerHindi2,
  ...readerHindi3,
  ...readerHindi4,
  ...readerHindi5,
  ...shellHindi,
}

export function localeText(locale: Locale): LocaleText {
  const tag = locale === 'hi' ? 'hi-IN' : 'en-US'
  return {
    locale,
    t(message, values = {}) {
      const translated =
        locale === 'hi' && Object.hasOwn(hindi, message) ? (hindi[message] ?? message) : message
      return translated.replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/gu, (match, name: string) =>
        Object.hasOwn(values, name) ? String(values[name]) : match,
      )
    },
    number(value, options) {
      return new Intl.NumberFormat(tag, options).format(value)
    },
    date(value, options) {
      const normalized =
        typeof value === 'string' && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/u.test(value)
          ? value.replace(' ', 'T') + 'Z'
          : value
      const date = new Date(normalized)
      return Number.isNaN(date.getTime())
        ? String(value)
        : new Intl.DateTimeFormat(tag, {
            ...(options ?? { dateStyle: 'medium', timeStyle: 'short' }),
            timeZone: 'UTC',
          }).format(date)
    },
  }
}
