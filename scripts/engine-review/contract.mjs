// Exact candidate definitions stay separate from the production engine registry.
export const candidate = Object.freeze({
  engine: 'mariadb',
  version: '11.4.14-MariaDB-ubu2404',
  operation: 'catalog',
  image: 'mariadb:11.4@sha256:2d8656065c956480df99c4ffb304ecf7e351195bff5b46ab8aefaad644dd36dd',
})

export function qualification(adapter) {
  async function inspect() {
    try {
      const result = await adapter.inspect()
      if (
        result?.engine === candidate.engine &&
        result.version === candidate.version &&
        result.identity === 'review_reader@localhost' &&
        result.namespace === 'demo' &&
        result.readOnly === true &&
        Array.isArray(result.tables) &&
        result.tables.length === 1 &&
        result.tables[0] === 'inventory'
      ) {
        return { operations: [candidate.operation], tables: ['inventory'] }
      }
    } catch {
      // A missing or interrupted observation cannot authorize a read.
    }
    return { operations: [], tables: [] }
  }
  return async (operation) => {
    if (operation !== 'capabilities' && operation !== candidate.operation) return null
    const { operations, tables } = await inspect()
    if (operation === 'capabilities') {
      return { engine: candidate.engine, version: candidate.version, operations, supported: false }
    }
    return operations.length ? { tables } : null
  }
}
