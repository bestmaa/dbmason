export type Engine = 'postgresql' | 'mysql'
export type Relation = [schema: string, name: string, kind: string]
export type Catalog = { database: string; relations: Relation[]; truncated: boolean }
