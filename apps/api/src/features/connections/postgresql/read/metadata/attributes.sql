SELECT a.attname::text,format_type(a.atttypid,a.atttypmod),
 CASE WHEN a.attidentity<>'' THEN 'Identity'
      WHEN a.atthasdef THEN 'Set (hidden)' ELSE 'None' END,
 CASE WHEN c.relkind='v' THEN 'Security invoker, security barrier' ELSE 'Heap' END
 FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
 JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname=$1 AND c.relname=$2 AND a.attnum>0 AND NOT a.attisdropped
 ORDER BY a.attnum LIMIT 513
