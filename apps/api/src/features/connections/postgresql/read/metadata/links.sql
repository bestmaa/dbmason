SELECT k.conname::text,ns.nspname::text,d.relname::text,a.attname::text,b.attname::text,pairs.seq,
 CASE WHEN k.convalidated AND d.relkind='r' AND o.oprnamespace='pg_catalog'::regnamespace AND o.oprname='='
      THEN cardinality(k.conkey)::bigint ELSE 0 END
 FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid
 JOIN pg_namespace n ON n.oid=c.relnamespace
 JOIN pg_class d ON d.oid=k.confrelid JOIN pg_namespace ns ON ns.oid=d.relnamespace
 CROSS JOIN LATERAL unnest(k.conkey,k.confkey,k.conpfeqop) WITH ORDINALITY pairs(src,dst,op,seq)
 JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=pairs.src
 JOIN pg_attribute b ON b.attrelid=d.oid AND b.attnum=pairs.dst
 JOIN pg_operator o ON o.oid=pairs.op
 WHERE n.nspname=$1 AND c.relname=$2 AND k.contype='f' AND c.relkind='r'
 ORDER BY k.oid,pairs.seq LIMIT 201
