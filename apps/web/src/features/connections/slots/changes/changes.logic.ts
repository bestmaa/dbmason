import type { Locale } from '../../../../shared/capabilities/locale/locale.types'
import { readFile, requestLimit, SizeError } from './changes.api'
import type { Row } from './changes.types'

export { change, SizeError } from './changes.api'
const rowLimit = 25
const columnLimit = 16
const cellLimit = 1024
const names = /^[A-Za-z0-9_]{1,63}$/u
const unsafeText = /[\u0000\uD800-\uDFFF]/u

export class InputError extends Error {}

function bytes(value: string) {
  return new TextEncoder().encode(value).length
}

export function name(value: string) {
  if (!names.test(value)) throw new InputError()
  return value
}

function value(text: string) {
  if (unsafeText.test(text)) throw new InputError()
  if (bytes(text) > cellLimit) throw new SizeError()
  return text
}

function within(size: number, maximum: number) {
  if (!size) throw new InputError()
  if (size > maximum) throw new SizeError()
}

function row(cells: [string, string | null][]): Row {
  within(cells.length, columnLimit)
  const fields = new Map<string, string | null>()
  for (const [key, text] of cells) {
    name(key)
    if (fields.has(key)) throw new InputError()
    fields.set(key, text === null ? null : value(text))
  }
  return Object.fromEntries(fields)
}

function rows(data: Row[]) {
  within(data.length, rowLimit)
  const first = Object.keys(data[0]!)
  for (const record of data) {
    if (Object.keys(record).length !== first.length || first.some((key) => !Object.hasOwn(record, key))) {
      throw new InputError()
    }
  }
  return data
}

export async function readImport(file: File) {
  if (file.size > requestLimit) throw new SizeError()
  const suffix = file.name.toLowerCase().split('.').at(-1)
  if (suffix !== 'csv' && suffix !== 'json') throw new InputError()
  const text = await readFile(file).catch(() => { throw new InputError() })
  return suffix === 'csv' ? csvRows(text) : jsonRows(text, true)
}

export function jsonRows(source: string, many: boolean) {
  if (bytes(source) > requestLimit) throw new SizeError()
  const text = source.replace(/^\uFEFF/u, '')
  const spaces = /[\t\r\n ]*/y
  const quoted = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/uy
  let cursor = 0

  function take(token: string) {
    spaces.lastIndex = cursor
    spaces.exec(text)
    cursor = spaces.lastIndex
    if (!text.startsWith(token, cursor)) return false
    cursor += token.length
    return true
  }

  function expect(token: string) {
    if (!take(token)) throw new InputError()
  }

  function string() {
    take('')
    quoted.lastIndex = cursor
    const match = quoted.exec(text)
    if (!match) throw new InputError()
    cursor = quoted.lastIndex
    const parsed: unknown = JSON.parse(match[0])
    if (typeof parsed !== 'string') throw new InputError()
    return parsed
  }

  function object() {
    expect('{')
    const entries: [string, string | null][] = []
    if (!take('}')) {
      do {
        const key = string()
        expect(':')
        entries.push([key, take('null') ? null : string()])
      } while (take(','))
      expect('}')
    }
    return row(entries)
  }

  const data: Row[] = []
  if (many) {
    expect('[')
    if (!take(']')) {
      do data.push(object())
      while (take(','))
      expect(']')
    }
  } else {
    data.push(object())
  }
  take('')
  if (cursor !== text.length) throw new InputError()
  return rows(data)
}

export function csvRows(source: string) {
  if (bytes(source) > requestLimit) throw new SizeError()
  const text = source.replace(/^\uFEFF/u, '')
  const quoted = /"(?:[^"]|"")*"/y
  const unquoted = /[^",\r\n]*/y
  const lines: (string | null)[][] = []
  let cursor = 0
  let cells: (string | null)[] = []
  while (true) {
    const isQuoted = text[cursor] === '"'
    const cell = isQuoted ? quoted : unquoted
    cell.lastIndex = cursor
    const match = cell.exec(text)
    if (!match) throw new InputError()
    const raw = match[0]
    cells.push(isQuoted ? raw.slice(1, -1).replaceAll('""', '"') : raw === '\\N' ? null : raw)
    cursor = cell.lastIndex
    const next = text[cursor]
    if (next === ',') {
      cursor++
      continue
    }
    if (next !== undefined && next !== '\n' && next !== '\r') throw new InputError()
    lines.push(cells)
    if (next === undefined) break
    cursor += next === '\r' && text[cursor + 1] === '\n' ? 2 : 1
    if (cursor === text.length) break
    cells = []
  }
  const [header, ...data] = lines
  if (!header || header.some((field) => field === null)) throw new InputError()
  return rows(
    data.map((record) => {
      if (record.length !== header.length) throw new InputError()
      return row(header.map((field, index) => [field ?? '', record[index]!]))
    }),
  )
}

export function changesCopy(locale: Locale) {
  const words = (en: string, hi: string) => (locale === 'hi' ? hi : en)
  return {
    title: words('Record changes', 'रिकॉर्ड में बदलाव'),
    intro: words(
      'Use a separately authorized database login to review and apply changes to one table.',
      'एक टेबल में बदलाव की समीक्षा करने और उन्हें लागू करने के लिए अलग से अधिकृत डेटाबेस लॉगिन इस्तेमाल करें।',
    ),
    operation: words('Operation', 'कार्रवाई'),
    operations: {
      insert: words('Insert record', 'रिकॉर्ड जोड़ें'),
      update: words('Update record', 'रिकॉर्ड बदलें'),
      delete: words('Delete record', 'रिकॉर्ड हटाएँ'),
      import: words('Import records', 'रिकॉर्ड आयात करें'),
    },
    database: words('Database', 'डेटाबेस'),
    user: words('Database user', 'डेटाबेस उपयोगकर्ता'),
    password: words('Database password', 'डेटाबेस पासवर्ड'),
    schema: words('Schema', 'स्कीमा'),
    table: words('Table', 'टेबल'),
    record: words('Record (JSON object)', 'रिकॉर्ड (JSON ऑब्जेक्ट)'),
    full: words(
      'Use exact column names and include every field, including the complete primary key. Enter integers as quoted decimal strings in JSON, such as "42", and use null for SQL NULL.',
      'सटीक कॉलम नाम और प्राइमरी की समेत सभी फ़ील्ड शामिल करें। JSON में पूर्णांकों को "42" जैसी उद्धृत दशमलव स्ट्रिंग और SQL NULL को null के रूप में लिखें।',
    ),
    keyOnly: words(
      'Include only the primary key fields. Enter integers as quoted canonical decimal strings, such as "42".',
      'केवल प्राइमरी की के फ़ील्ड शामिल करें। पूर्णांकों को "42" जैसी उद्धृत दशमलव स्ट्रिंग के रूप में लिखें।',
    ),
    file: words('CSV or JSON file', 'CSV या JSON फ़ाइल'),
    fileHelp: words(
      'Upload 1–25 UTF-8 records. Use exact column names as CSV headers or JSON object fields. JSON files contain an array of records. In CSV, unquoted \\N represents SQL NULL.',
      '1–25 UTF-8 रिकॉर्ड अपलोड करें। CSV हेडर या JSON ऑब्जेक्ट फ़ील्ड के लिए सटीक कॉलम नाम इस्तेमाल करें। JSON फ़ाइल में रिकॉर्ड की एक सरणी होती है। CSV में बिना उद्धरण वाला \\N SQL NULL है।',
    ),
    duplicates: words('Duplicate keys', 'डुप्लिकेट कुंजियाँ'),
    duplicateChoices: {
      reject: words('Reject duplicates', 'डुप्लिकेट अस्वीकार करें'),
      skipExact: words('Skip exact matches', 'पूरी तरह मेल खाने वाले रिकॉर्ड छोड़ें'),
    },
    review: words('Preview changes', 'बदलावों का पूर्वावलोकन करें'),
    apply: words('Confirm and apply', 'पुष्टि करें और लागू करें'),
    cancel: words('Cancel', 'रद्द करें'),
    reviewing: words('Checking the selected records…', 'चुने गए रिकॉर्ड की जाँच हो रही है…'),
    applying: words('Applying reviewed changes…', 'समीक्षित बदलाव लागू हो रहे हैं…'),
    reviewHeading: words('Review changes', 'बदलावों की समीक्षा करें'),
    key: words('Primary key', 'प्राइमरी की'),
    before: words('Current values', 'मौजूदा मान'),
    after: words('Submitted values', 'सबमिट किए गए मान'),
    noRecord: words('No record', 'कोई रिकॉर्ड नहीं'),
    source: words('Source records', 'स्रोत रिकॉर्ड'),
    failed: words('Failed', 'असफल'),
    expected: words('Expected affected records', 'बदलने वाले रिकॉर्ड की अपेक्षित संख्या'),
    verified: words('Changes verified', 'बदलाव सत्यापित हुए'),
    resume: words('Select a file and enter the password for a fresh preview.', 'नए पूर्वावलोकन के लिए फ़ाइल चुनें और पासवर्ड दर्ज करें।'),
    reselect: words('Choose another file', 'दूसरी फ़ाइल चुनें'),
    blocked: words('The batch is blocked. No records were changed.', 'बैच रोक दिया गया। कोई रिकॉर्ड नहीं बदला गया।'),
    reenter: words('Re-enter the database password to confirm this review.', 'इस समीक्षा की पुष्टि करने के लिए डेटाबेस पासवर्ड फिर से दर्ज करें।'),
    request: words('Audit request', 'ऑडिट अनुरोध'),
    outcomes: {
      ready: words('Ready', 'तैयार'),
      inserted: words('Inserted', 'जोड़ा गया'),
      updated: words('Updated', 'बदला गया'),
      deleted: words('Deleted', 'हटाया गया'),
      skipped: words('Skipped', 'छोड़ा गया'),
      invalid: words('Invalid fields or values', 'अमान्य फ़ील्ड या मान'),
      conflict: words('Key conflict', 'कुंजी का टकराव'),
      notApplied: words('Batch not applied', 'बैच लागू नहीं हुआ'),
    },
    errors: {
      input: words('Check the target, field names, value types and file format.', 'लक्ष्य, फ़ील्ड नाम, मान के प्रकार और फ़ाइल प्रारूप की जाँच करें।'),
      size: words('Use up to 16 columns, 1,024 UTF-8 bytes per value and 8 KiB per request.', 'अधिकतम 16 कॉलम, हर मान के लिए 1,024 UTF-8 बाइट और हर अनुरोध के लिए 8 KiB इस्तेमाल करें।'),
      denied: words('The session or database login cannot make this change.', 'इस सत्र या डेटाबेस लॉगिन से यह बदलाव नहीं किया जा सकता।'),
      stale: words('Review expired, target changed or write conflicted. Check current data and preview again.', 'समीक्षा समाप्त हुई, लक्ष्य बदला या लिखने में टकराव हुआ। मौजूदा डेटा जाँचें और दोबारा पूर्वावलोकन करें।'),
      busy: words('The service is busy. Start a new preview in a moment.', 'सेवा व्यस्त है। कुछ देर बाद नया पूर्वावलोकन शुरू करें।'),
      previewFailed: words('The preview could not be completed.', 'पूर्वावलोकन पूरा नहीं हो सका।'),
      uncertain: words('The outcome is uncertain. Check the audit trail and live records before making another change.', 'नतीजा अनिश्चित है। दूसरा बदलाव करने से पहले ऑडिट ट्रेल और मौजूदा रिकॉर्ड की जाँच करें।'),
    },
  }
}

export type Copy = ReturnType<typeof changesCopy>
