pub(super) const TABLES: &str = "SELECT table_schema::text, table_name::text, table_type::text
         FROM information_schema.tables
         WHERE table_schema NOT IN ('information_schema','pg_catalog')
           AND has_schema_privilege(table_schema, 'USAGE')
           AND has_table_privilege(format('%I.%I', table_schema, table_name), 'SELECT')
         ORDER BY table_schema, table_name LIMIT 101";
