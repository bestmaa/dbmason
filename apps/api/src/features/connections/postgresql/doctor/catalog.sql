SELECT NOT pg_is_in_recovery() AND current_setting('default_transaction_read_only')='off',
       has_database_privilege(current_database(),'CREATE'), n.oid IS NOT NULL,
       COALESCE(has_schema_privilege(n.oid,'USAGE'),false),
       COALESCE(has_schema_privilege(n.oid,'CREATE'),false),
       COALESCE(has_sequence_privilege(c.oid,'USAGE') OR has_sequence_privilege(c.oid,'UPDATE'),false)
FROM (SELECT 1) marker
LEFT JOIN pg_namespace n ON n.nspname::text=$1
LEFT JOIN pg_class c ON c.relnamespace=n.oid AND c.relname::text=$2 AND c.relkind='S'
