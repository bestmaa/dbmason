import { closeSync, constants, fstatSync, openSync, readFileSync, realpathSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const revision = z.string().regex(/^[a-f0-9]{40}$/)
const digest = z.string().regex(/^sha256:[a-f0-9]{64}$/)
const alias = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,47}$/)
const passed = z.literal(true)
const engine = z.strictObject({
  name: z.enum(['postgresql', 'mysql']),
  version: z.string().regex(/^\d+(\.\d+){1,3}$/),
  tls: z.enum(['verify-full', 'require', 'prefer', 'disable']),
})
const source = z.discriminatedUnion('baseline', [
  z.strictObject({
    baseline: z.literal('v0.2.1'),
    revision: z.literal('6d956d8ce0535cac6be69ad8312f28db5972ebe1'),
    image: z.literal('sha256:5721f21d9460f8691161d43316f3b3a6273b00780870242497aa98e97af729e3'),
    schema: z.literal('20260720_095859_initial'),
    factor: z.literal('unsupported'),
  }),
  z.strictObject({
    baseline: z.literal('ce664e6'),
    revision: z.literal('ce664e60308884a2c959c95ce42ac55e8e0f9088'),
    image: digest,
    schema: z.literal('20260728_173241_add_external_connection_endpoint'),
    factor: z.enum(['verified', 'disabled']),
  }),
])
const recovery = z.strictObject({
  trigger: alias,
  durationMs: z.int().positive(),
  restoredImage: digest,
  originalStorageVerified: passed,
  ownerLoginVerified: passed,
  grantsUnchanged: passed,
})
const inventory = z.strictObject({
  installation: alias,
  operator: alias,
  evidence: alias,
  source,
  candidate: z.strictObject({ revision, image: digest }),
  storage: z.strictObject({
    volume: alias,
    backup: alias,
    spaceVerified: passed,
    locksVerified: passed,
  }),
  keys: z.strictObject({ encryptionAvailable: passed, applicationSecretAvailable: passed }),
  engines: z.array(engine).nonempty(),
  ingress: z.enum(['https', 'isolated-loopback']),
  writersStopped: passed,
  consistentSnapshot: passed,
  migratedOnce: passed,
  unknownSchemaRejected: passed,
  connectionIdsMatch: passed,
  rolesMatch: passed,
  auditMatches: passed,
  setupClosed: passed,
  candidateLoginVerified: passed,
  factorStateVerified: passed,
  grantsUnchanged: passed,
  beforeCutover: recovery,
  afterCutover: recovery,
})

export function verifyRecord(data) {
  const record = inventory.parse(data)
  if (
    record.storage.volume === record.storage.backup ||
    record.source.image === record.candidate.image ||
    [record.beforeCutover, record.afterCutover].some(
      (result) => result.restoredImage !== record.source.image,
    )
  ) {
    throw new Error('Mismatched recovery evidence')
  }
}

function verifyFile(path) {
  const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
  if (realpathSync(path).startsWith(root + sep)) throw new Error('Private records only')
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.uid !== process.getuid() || stat.mode & 0o077 || stat.size > 65536)
      throw new Error('Unsafe record')
    verifyRecord(JSON.parse(readFileSync(fd, 'utf8')))
  } finally {
    closeSync(fd)
  }
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3) throw new Error('One private record required')
    verifyFile(process.argv[2])
    console.log(
      'Recovery record complete. Confirm the evidence against the installation before approval.',
    )
  } catch {
    console.error('Recovery record incomplete, unrecognized or unsafe. Hold publication.')
    process.exitCode = 1
  }
}
