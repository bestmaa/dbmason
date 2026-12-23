import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LocaleContext } from './shared/capabilities/locale/useLocale'
import { localeText } from './shared/capabilities/locale/locale.logic'
import type { Locale } from './shared/capabilities/locale/locale.types'
import './shared/capabilities/locale/locale.css'

function initialLocale(): Locale {
  try {
    return localStorage.getItem('dbmason-language') === 'hi' ? 'hi' : 'en'
  } catch {
    return 'en'
  }
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(initialLocale)
  const text = useMemo(() => localeText(locale), [locale])
  useEffect(() => {
    document.documentElement.lang = locale
    document.title = text.t('Database explorer · DBMason')
    const source = document.getElementById('source-link')
    if (source) source.textContent = text.t('DBMason source')
    try {
      localStorage.setItem('dbmason-language', locale)
    } catch {
      // Language switching remains available when browser storage is restricted.
    }
  }, [locale, text])
  return (
    <LocaleContext.Provider value={text}>
      <div className="locale-control">
        <label>
          Language / भाषा{' '}
          <select
            value={locale}
            onChange={(event) => setLocale(event.currentTarget.value === 'hi' ? 'hi' : 'en')}
          >
            <option value="en" lang="en">
              English
            </option>
            <option value="hi" lang="hi">
              हिन्दी
            </option>
          </select>
        </label>
      </div>
      {children}
    </LocaleContext.Provider>
  )
}
