import { createContext, useContext } from 'react'
import { localeText } from './locale.logic'
import type { LocaleText } from './locale.types'
export type { Locale, Translate } from './locale.types'

export const LocaleContext = createContext<LocaleText>(localeText('en'))

export function useLocale(): LocaleText {
  return useContext(LocaleContext)
}
