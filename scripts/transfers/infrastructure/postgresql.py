"""PostgreSQL 17 transfer adapter."""
import re

from model import MAX_CELL, MAX_ROWS, name, require


def client(database, user):
    return (["psql", "-XwqAt", "-F", "\t", "-v", "ON_ERROR_STOP=1", "-U", user,
             "-h", "127.0.0.1", "-d", database], "PGPASSWORD")


def table_name(schema, table):
    return f'"{schema}"."{table}"'


SETTINGS = """SET search_path=pg_catalog;
SET statement_timeout='5s';
SET lock_timeout='1s';
SET TIME ZONE 'UTC';
SET client_encoding='UTF8';
"""


def describe(execute, user, database, schema, table, writing):
    target = table_name(schema, table)
    rows = execute(SETTINGS + f"""
BEGIN READ ONLY;
SELECT a.attname,format_type(a.atttypid,a.atttypmod),NOT a.attnotnull,
       a.attnum=ANY(i.indkey),a.attidentity<>'',coalesce(l.collname,'-')
FROM pg_class t JOIN pg_attribute a ON a.attrelid=t.oid
JOIN pg_index i ON i.indrelid=t.oid AND i.indisprimary AND i.indnatts=1
LEFT JOIN pg_collation l ON l.oid=a.attcollation
JOIN pg_roles r ON r.rolname=current_user
WHERE t.oid='{target}'::regclass AND current_user='{user}' AND current_database()='{database}'
 AND NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls)
 AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member=r.oid)
 AND NOT has_database_privilege(current_database(),'CREATE')
 AND NOT has_schema_privilege('{schema}','CREATE')
 AND NOT EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema'
    AND c.relkind IN ('r','v','f','p','m') AND c.oid<>t.oid
    AND has_table_privilege(c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN'))
 AND has_table_privilege(t.oid,'SELECT') AND has_table_privilege(t.oid,'INSERT')={writing}
 AND NOT has_table_privilege(t.oid,'UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN,
                                     SELECT WITH GRANT OPTION,INSERT WITH GRANT OPTION')
 AND t.relkind='r' AND t.relpersistence='p' AND NOT (t.relhassubclass OR t.relispartition
      OR t.relrowsecurity OR t.relhasrules OR t.relhastriggers)
 AND a.attnum>0 AND NOT a.attisdropped
 AND NOT EXISTS (SELECT FROM pg_attribute b WHERE b.attrelid=t.oid
      AND (b.attacl IS NOT NULL OR b.attgenerated<>'' OR (b.atthasdef AND b.attidentity='')))
ORDER BY a.attnum LIMIT 9;
ROLLBACK;""")
    require(1 <= len(rows) <= 8, "unsupported-schema-or-access")
    fields = {}
    for column, sql, nullable, key, generated, collation in rows:
        kind = {"bytea": "binary", "timestamp(6) with time zone": "instant"}.get(sql, sql)
        kind = kind.replace("numeric(", "decimal(").replace("character varying(", "varchar(")
        require(re.fullmatch(r"bigint|instant|binary|decimal\(\d+,\d+\)|varchar\(\d+\)", kind),
                "incompatible-type")
        fields[name(column)] = dict(type=kind, nullable=nullable == "t", key=key == "t",
                                    generated=generated == "t", collation=collation if collation != "-" else None)
    return fields


def read(table, names, fields):
    expressions = []
    for column, field in zip(names, fields):
        cell = f'"{column}"'
        if field["type"] == "instant":
            # Formatting a BC date without its era could turn it into a valid AD instant.
            cell = (f"CASE WHEN {cell} IS NULL THEN NULL WHEN {cell} BETWEEN "
                    f"'1970-01-01 00:00:01+00' AND '2038-01-19 03:14:07+00' "
                    f"THEN to_char({cell},'YYYY-MM-DD HH24:MI:SS.US') ELSE '!' END")
        if field["type"] != "binary":
            cell = f"convert_to({cell}::text,'UTF8')"
        expressions.append(f"coalesce(CASE WHEN octet_length({cell})>{MAX_CELL} "
                           f"THEN '!' ELSE encode({cell},'hex') END,'-')")
    return SETTINGS + f"""BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT {','.join(expressions)} FROM {table} ORDER BY "{names[0]}" LIMIT {MAX_ROWS + 1};
SELECT 'complete';
ROLLBACK;"""


def literal(cell, field):
    if cell is None:
        return "NULL"
    value = f"decode('{cell}','hex')"
    kind = field["type"]
    if kind == "binary":
        return value
    cast = {"instant": "timestamptz", "bigint": "bigint"}.get(kind, "numeric" if kind.startswith("decimal") else "text")
    return f"convert_from({value},'UTF8')::{cast}"


def insert(table, names, fields, rows):
    columns = ",".join(f'"{column}"' for column in names)
    values = ["(" + ",".join(map(literal, row, fields)) + ")" for row in rows]
    return SETTINGS + f"BEGIN; INSERT INTO {table} ({columns}) VALUES {','.join(values)}; COMMIT;"
