const quote = (name) => '`' + name.replaceAll('`', '``') + '`'
const definition = (field) => quote(field.name) + ' ' + (field.type === 'integer' ? 'INT' : 'TEXT')

export function mysql(schema, step) {
  if (step.kind === 'renameSchema' || step.kind === 'transferOwner')
    throw new Error('Unsupported MySQL step')
  const ns = quote(schema) + '.'
  const table = ns + quote(step.table)
  const alter = 'ALTER TABLE ' + table + ' '
  const columns = () => '(' + step.columns.map(quote).join(', ') + ')'
  switch (step.kind) {
    case 'createTable':
      return (
        'CREATE TABLE ' + table + ' (' + step.columns.map(definition).join(', ') + ') ENGINE=InnoDB'
      )
    case 'renameTable':
      return 'RENAME TABLE ' + table + ' TO ' + ns + quote(step.to)
    case 'addColumn':
      return alter + 'ADD COLUMN ' + definition(step)
    case 'addUnique':
      return alter + 'ADD CONSTRAINT ' + quote(step.name) + ' UNIQUE ' + columns()
    case 'createIndex':
      return 'CREATE INDEX ' + quote(step.name) + ' ON ' + table + ' ' + columns()
    case 'dropColumn':
      return alter + 'DROP COLUMN ' + quote(step.name)
    case 'dropTable':
      return 'DROP TABLE ' + table
    case 'dropIndex':
      return 'DROP INDEX ' + quote(step.name) + ' ON ' + table
    default:
      throw new Error('Unsupported MySQL step')
  }
}

export const catalog = `SET SESSION max_execution_time=5000, lock_wait_timeout=1, group_concat_max_len=65536;
START TRANSACTION READ ONLY;
WITH facts AS (
  SELECT JSON_OBJECT('kind','table','table',TABLE_NAME,'owner',NULL) AS item
  FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'
  UNION ALL
  SELECT JSON_OBJECT('kind','column','table',c.TABLE_NAME,'name',c.COLUMN_NAME,
    'type',IF(c.COLUMN_TYPE='int','integer',c.COLUMN_TYPE))
  FROM information_schema.columns c JOIN information_schema.tables t USING(TABLE_SCHEMA,TABLE_NAME)
  WHERE c.TABLE_SCHEMA=DATABASE() AND t.TABLE_TYPE='BASE TABLE'
  UNION ALL
  SELECT JSON_OBJECT('kind','index','table',TABLE_NAME,'name',IF(INDEX_NAME='PRIMARY','primary',INDEX_NAME),
    'unique',CAST(IF(NON_UNIQUE=0,'true','false') AS JSON),
    'columns',CAST(CONCAT('[',GROUP_CONCAT(COALESCE(JSON_QUOTE(COLUMN_NAME),'null') ORDER BY SEQ_IN_INDEX),']') AS JSON))
  FROM information_schema.statistics WHERE TABLE_SCHEMA=DATABASE() GROUP BY TABLE_NAME,INDEX_NAME,NON_UNIQUE
  UNION ALL
  SELECT JSON_OBJECT('kind','view','table',u.TABLE_NAME,'schema',u.VIEW_SCHEMA,'name',u.VIEW_NAME,
    'revision',MD5(v.VIEW_DEFINITION))
  FROM information_schema.view_table_usage u JOIN information_schema.views v
    ON v.TABLE_SCHEMA=u.VIEW_SCHEMA AND v.TABLE_NAME=u.VIEW_NAME
  WHERE u.TABLE_SCHEMA=DATABASE()
  UNION ALL
  SELECT JSON_OBJECT('kind','foreignKey','name',CONSTRAINT_NAME,'schema',TABLE_SCHEMA,'table',TABLE_NAME,
    'targetSchema',REFERENCED_TABLE_SCHEMA,'target',REFERENCED_TABLE_NAME,
    'columns',CAST(CONCAT('[',GROUP_CONCAT(JSON_QUOTE(COLUMN_NAME) ORDER BY ORDINAL_POSITION),']') AS JSON),
    'references',CAST(CONCAT('[',GROUP_CONCAT(JSON_QUOTE(REFERENCED_COLUMN_NAME) ORDER BY ORDINAL_POSITION),']') AS JSON))
  FROM information_schema.key_column_usage WHERE REFERENCED_TABLE_NAME IS NOT NULL
    AND (TABLE_SCHEMA=DATABASE() OR REFERENCED_TABLE_SCHEMA=DATABASE())
  GROUP BY TABLE_SCHEMA,TABLE_NAME,CONSTRAINT_NAME,REFERENCED_TABLE_SCHEMA,REFERENCED_TABLE_NAME
)
SELECT JSON_OBJECT('kind','scope','engine','mysql','actor',SUBSTRING_INDEX(CURRENT_USER(),'@',1),
  'database',DATABASE(),'schema',DATABASE(),'count',(SELECT COUNT(*) FROM facts))
UNION ALL SELECT item FROM facts LIMIT 4098;
ROLLBACK;
`
