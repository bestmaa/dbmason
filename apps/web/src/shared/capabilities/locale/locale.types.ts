export type Locale = 'en' | 'hi'
export type Translate = (message: string, values?: Record<string, string | number>) => string

export interface LocaleText {
  locale: Locale
  t: Translate
  number: (value: number, options?: Intl.NumberFormatOptions) => string
  date: (value: Date | string | number, options?: Intl.DateTimeFormatOptions) => string
}
