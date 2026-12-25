import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { format } from 'prettier'

const source = JSON.parse(readFileSync('contracts/workspace-v1.json', 'utf8'))
const { schemas } = source.components
const [path, route] = Object.entries(source.paths).find(
  ([, item]) => item.get?.operationId === 'readCatalog',
)
const session = Object.keys(source.paths).find(
  (key) => source.paths[key].post?.operationId === 'login',
)
assert.equal(source.paths[session].delete.operationId, 'logout')
assert.equal(route.get.parameters[0].schema.$ref, '#/components/schemas/Engine')
assert.equal(
  route.get.responses[200].content['application/json'].schema.$ref,
  '#/components/schemas/Catalog',
)
const [readPath, read] = Object.entries(source.paths).find(
  ([, item]) => item.post?.operationId === 'readWorkspace',
)
assert.equal(
  read.post.requestBody.content['application/json'].schema.$ref,
  '#/components/schemas/ReadRequest',
)
assert.equal(
  read.post.responses[200].content['application/json'].schema.$ref,
  '#/components/schemas/ReadResult',
)
const codes = Object.entries({ ...route.get.responses, ...read.post.responses }).filter(
  ([status]) => status !== '200',
)
assert.deepEqual(
  [...new Set(codes.map(([, item]) => item['x-code']))].sort(),
  schemas.Failure.properties.error.properties.code.enum.toSorted(),
)

function validator(node) {
  if (node.$ref) {
    const name = node.$ref.split('/').pop()
    assert.ok(Object.hasOwn(schemas, name))
    return name + 'Schema'
  }
  if (node.oneOf) return 'z.union([' + node.oneOf.map(validator).join(',') + '])'
  if (node.type === 'integer')
    return 'z.number().int().min(' + node.minimum + ').max(' + node.maximum + ')'
  if (node.enum) return 'z.enum(' + JSON.stringify(node.enum) + ')'
  if (Array.isArray(node.type)) {
    assert.deepEqual(node.type, ['string', 'null'])
    let expression = 'z.string()'
    if (node.maxLength) expression += '.max(' + node.maxLength + ')'
    if (node.pattern) expression += '.regex(new RegExp(' + JSON.stringify(node.pattern) + '))'
    return expression + '.nullable()'
  }
  if (node.maxLength) return 'z.string().max(' + node.maxLength + ')'
  if (node.type === 'object') {
    assert.equal(node.additionalProperties, false)
    assert.deepEqual(node.required, Object.keys(node.properties))
    const fields = Object.entries(node.properties).map(
      ([key, value]) => JSON.stringify(key) + ':' + validator(value),
    )
    return 'z.strictObject({' + fields.join(',') + '})'
  }
  if (node.type === 'array') {
    const minimum = node.minItems ? '.min(' + node.minItems + ')' : ''
    return 'z.array(' + validator(node.items) + ')' + minimum + '.max(' + node.maxItems + ')'
  }
  if (['boolean', 'string'].includes(node.type)) return 'z.' + node.type + '()'
  throw new Error('Unsupported contract shape')
}

const generate = (reader) =>
  Object.entries(schemas)
    .filter(([name]) => name.startsWith('Read') === reader)
    .map(
      ([name, node]) =>
        'export const ' +
        name +
        'Schema = ' +
        validator(node) +
        '\nexport type ' +
        name +
        ' = z.infer<typeof ' +
        name +
        'Schema>',
    )
const ts = [
  "import {z} from 'zod'",
  ...generate(false),
  'export const sessionPath = ' + JSON.stringify(session),
  'export async function changeSession(key?:string) {',
  "const options = key === undefined ? {method:'DELETE'} : {method:'POST', body:key}",
  'return fetch(sessionPath, options)',
  '}',
  'export async function readCatalog(engine: Engine, signal: AbortSignal) {',
  'const url = ' + JSON.stringify(path) + '.replace("{engine}", EngineSchema.parse(engine))',
  'const response = await fetch(url, {signal, cache:"no-store"})',
  'const data: unknown = await response.json()',
  'if (!response.ok) return {ok:false as const, status:response.status, ...FailureSchema.parse(data)}',
  'return {ok:true as const, catalog:CatalogSchema.parse(data)}',
  '}',
].join('\n')
const rs = [
  "pub fn code(status: u16) -> &'static str {",
  '    match status {',
  ...codes.map(([n, item]) => '        ' + n + ' => "' + item['x-code'] + '",'),
  '        _ => "DATABASE_UNAVAILABLE",',
  '    }',
  '}',
  '',
].join('\n')
const reader = [
  "import {z} from 'zod'",
  ...generate(true),
  "export async function readWorkspace(engine:'postgresql'|'mysql',request:ReadRequest,signal:AbortSignal){",
  'const path=' + JSON.stringify(readPath) + ".replace('{engine}',engine)",
  "const response=await fetch(path,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(ReadRequestSchema.parse(request)),signal})",
  'if(!response.ok)throw new Error(String(response.status))',
  'const data:unknown=await response.json()',
  'return ReadResultSchema.parse(data)',
  '}',
].join('\n')
const outputs = new Map([
  [
    'apps/web/src/features/connections/slots/reader/reader.api.ts',
    await format(reader, { parser: 'typescript', semi: false, singleQuote: true, printWidth: 100 }),
  ],
  [
    'apps/web/src/features/catalog/catalog.api.ts',
    await format(ts, { parser: 'typescript', semi: false, singleQuote: true, printWidth: 100 }),
  ],
  ['apps/api/src/http/codes.rs', rs],
])
for (const [file, content] of outputs) {
  if (process.argv.includes('--check'))
    assert.equal(
      readFileSync(file, 'utf8').replaceAll('\r\n', '\n'),
      content,
      'Contract drift in ' + file,
    )
  else writeFileSync(file, content)
}
