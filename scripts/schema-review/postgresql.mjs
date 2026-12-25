const quote = (name) => '"' + name.replaceAll('"', '""') + '"'
const definition = (field) =>
  quote(field.name) + ' ' + (field.type === 'integer' ? 'integer' : 'text')

export function postgres(schema, step) {
  const ns = quote(schema)
  if (step.kind === 'renameSchema') return 'ALTER SCHEMA ' + ns + ' RENAME TO ' + quote(step.to)
  const table = ns + '.' + quote(step.table)
  const alter = 'ALTER TABLE ONLY ' + table + ' '
  const columns = () => '(' + step.columns.map(quote).join(', ') + ')'
  switch (step.kind) {
    case 'createTable':
      return 'CREATE TABLE ' + table + ' (' + step.columns.map(definition).join(', ') + ')'
    case 'renameTable':
      return alter + 'RENAME TO ' + quote(step.to)
    case 'transferOwner':
      return alter + 'OWNER TO ' + quote(step.to)
    case 'addColumn':
      return alter + 'ADD COLUMN ' + definition(step)
    case 'addUnique':
      return alter + 'ADD CONSTRAINT ' + quote(step.name) + ' UNIQUE ' + columns()
    case 'createIndex':
      return 'CREATE INDEX ' + quote(step.name) + ' ON ' + table + ' ' + columns()
    case 'dropColumn':
      return alter + 'DROP COLUMN ' + quote(step.name) + ' RESTRICT'
    case 'dropTable':
      return 'DROP TABLE ' + table + ' RESTRICT'
    case 'dropIndex':
      return 'DROP INDEX ' + ns + '.' + quote(step.name) + ' RESTRICT'
    default:
      throw new Error('Unsupported PostgreSQL step')
  }
}

export const catalog = `BEGIN READ ONLY;
SET LOCAL search_path TO pg_catalog;
SET LOCAL statement_timeout TO '5s';
SET LOCAL lock_timeout TO '1s';
WITH ns AS (SELECT oid,nspname FROM pg_namespace WHERE nspname=:'schema'),
tables AS (
  SELECT c.* FROM pg_class c JOIN ns ON ns.oid=c.relnamespace WHERE c.relkind='r'
), facts AS (
  SELECT jsonb_build_object('kind','table','table',relname,'owner',pg_get_userbyid(relowner)) AS item FROM tables
  UNION ALL
  SELECT jsonb_build_object('kind','column','table',t.relname,'name',a.attname,'type',format_type(a.atttypid,a.atttypmod))
  FROM tables t JOIN pg_attribute a ON a.attrelid=t.oid WHERE a.attnum>0 AND NOT a.attisdropped
  UNION ALL
  SELECT jsonb_build_object('kind','index','table',t.relname,'name',i.relname,'unique',k.indisunique,
    'columns',ARRAY(SELECT a.attname FROM unnest(k.indkey) WITH ORDINALITY u(id,pos)
      LEFT JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=u.id ORDER BY pos))
  FROM tables t JOIN pg_index k ON k.indrelid=t.oid JOIN pg_class i ON i.oid=k.indexrelid
  UNION ALL
  SELECT DISTINCT jsonb_build_object('kind','view','table',t.relname,'schema',n.nspname,'name',v.relname,
    'revision',md5(pg_get_viewdef(v.oid)))
  FROM tables t JOIN pg_depend d ON d.refobjid=t.oid AND d.refclassid='pg_class'::regclass
    JOIN pg_rewrite r ON r.oid=d.objid AND d.classid='pg_rewrite'::regclass
    JOIN pg_class v ON v.oid=r.ev_class JOIN pg_namespace n ON n.oid=v.relnamespace
  WHERE v.relkind IN ('m','v')
  UNION ALL
  SELECT jsonb_build_object('kind','foreignKey','name',f.conname,'schema',sn.nspname,'table',s.relname,
    'targetSchema',tn.nspname,'target',t.relname,
    'columns',ARRAY(SELECT a.attname FROM unnest(f.conkey) WITH ORDINALITY u(id,pos)
       JOIN pg_attribute a ON a.attrelid=s.oid AND a.attnum=u.id ORDER BY pos),
    'references',ARRAY(SELECT a.attname FROM unnest(f.confkey) WITH ORDINALITY u(id,pos)
       JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=u.id ORDER BY pos))
  FROM pg_constraint f JOIN pg_class s ON s.oid=f.conrelid JOIN pg_class t ON t.oid=f.confrelid
    JOIN pg_namespace sn ON sn.oid=s.relnamespace JOIN pg_namespace tn ON tn.oid=t.relnamespace
  WHERE f.contype='f' AND (s.relnamespace IN (SELECT oid FROM ns) OR t.relnamespace IN (SELECT oid FROM ns))
)
SELECT jsonb_build_object('kind','scope','engine','postgresql','actor',current_user,
  'database',current_database(),'schema',nspname,'count',(SELECT count(*) FROM facts)) FROM ns
UNION ALL SELECT item FROM facts LIMIT 4098;
ROLLBACK;
`
