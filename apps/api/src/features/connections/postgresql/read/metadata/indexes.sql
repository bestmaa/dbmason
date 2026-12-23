SELECT d.relname::text,
 CASE WHEN i.indisprimary THEN 'Primary key'
      WHEN EXISTS (SELECT FROM pg_constraint k WHERE k.conindid=d.oid AND k.contype='u') THEN 'Unique constraint'
      WHEN i.indisunique THEN 'Unique index' ELSE 'Index' END,
 am.amname::text,
 CASE WHEN i.indisvalid AND i.indisready AND i.indexprs IS NULL AND i.indpred IS NULL
      THEN coalesce(a.attname::text,'') ELSE '' END,
 (part+1)::bigint,i.indnatts::bigint,i.indnkeyatts::bigint
 FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace
 JOIN pg_class d ON d.oid=i.indexrelid JOIN pg_am am ON am.oid=d.relam
 CROSS JOIN LATERAL generate_series(0,i.indnatts-1) part
 LEFT JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=i.indkey[part] AND NOT a.attisdropped
 WHERE n.nspname=$1 AND c.relname=$2
 ORDER BY d.oid,part LIMIT 201
