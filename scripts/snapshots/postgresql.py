"""PostgreSQL 17. Narrow profile for ordinary public tables with a single owner."""
from runtime import execute
from vault import digest, name, require


def query(container, database, sql):
    return execute(container, "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-U",
                   "dbm_snapshot", "-d", database, data=sql.encode()).decode().splitlines()


def version(container, database):
    return [query(container, database, "SHOW server_version_num")[0],
            execute(container, "pg_dump", "--version").decode().strip()]


def inventory(container, database):
    invalid = query(container, database, """
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
        AND (n.nspname <> 'public' OR c.relkind NOT IN ('r','i') OR
             c.relowner <> current_user::regrole OR c.relacl IS NOT NULL OR
             c.relrowsecurity OR c.relispartition OR c.relpersistence <> 'p')
      UNION ALL SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace
      UNION ALL SELECT 1 FROM pg_trigger WHERE NOT tgisinternal
      UNION ALL SELECT 1 FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
        WHERE c.relnamespace='public'::regnamespace AND a.attacl IS NOT NULL
      UNION ALL SELECT 1 FROM pg_roles WHERE rolname=current_user AND
        (rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls OR rolreplication)
      LIMIT 1""")
    require(not invalid)
    tables = query(container, database, """
      SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace
        AND relkind='r' ORDER BY relname""")
    links = query(container, database, """
      SELECT a.relname||':'||b.relname FROM pg_constraint k
      JOIN pg_class a ON k.conrelid=a.oid JOIN pg_class b ON k.confrelid=b.oid
      WHERE k.contype='f' AND a.relnamespace='public'::regnamespace ORDER BY 1""")
    return tables, links


def dump(container, database, tables, schema=False):
    options = ["--no-privileges", "--no-owner", "--no-tablespaces", "--no-comments",
               "--no-security-labels", "--strict-names", "--lock-wait-timeout=3000"]
    for table in tables:
        options.extend(["--table", "public." + name(table)])
    options.append("--schema-only" if schema else "--format=custom")
    return execute(container, "pg_dump", "-U", "dbm_snapshot", "-d", database, *options)


def proof(container, database, tables):
    ddl = dump(container, database, tables, True)
    # PostgreSQL emits a different psql restriction key on each plain dump.
    schema = b"\n".join(row for row in ddl.splitlines()
                        if not row.startswith((b"\\restrict ", b"\\unrestrict ")))
    counts = [int(query(container, database, f'SELECT count(*) FROM public."{name(t)}"')[0])
              for t in tables]
    return dict(schema=digest(schema), counts=counts, owner="dbm_snapshot", acl="owner-only")
