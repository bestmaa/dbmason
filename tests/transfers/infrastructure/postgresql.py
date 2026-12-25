def setup(reader, password):
    role = "transfer_reader" if reader else "transfer_writer"
    table = "items" if reader else "stage"
    key = "id bigint GENERATED ALWAYS AS IDENTITY" if reader else "item_key bigint"
    rights = "SELECT" if reader else "SELECT,INSERT"
    collation = "C" if reader else "POSIX"
    ddl = f"""
    CREATE ROLE {role} LOGIN PASSWORD '{password}';
    CREATE TABLE {table} ({key} PRIMARY KEY, amount numeric(24,6),
      label varchar(80) COLLATE "{collation}", raw bytea, happened timestamp(6) with time zone);
    GRANT {rights} ON {table} TO {role};"""
    if reader:
        ddl += """
        INSERT INTO items (amount,label,raw,happened) VALUES
          (999999999999999999.000001,'雪❄️🙂',decode('00ff09','hex'),'2026-01-31 16:31:10.123456+05:30'),
          (NULL,NULL,NULL,NULL),(-0.100000,'',decode('','hex'),'2024-05-03 03:05:06-07'),
          (0,'A',NULL,NULL),(1.23,'a',NULL,NULL);"""
    return ddl


SOURCE = "SELECT row_to_json(items) FROM items ORDER BY id;"
GRANTS = "SELECT relacl FROM pg_class WHERE relname='stage';"
CORRUPT = "UPDATE stage SET label='changed' WHERE item_key=3;"
RESET = "TRUNCATE stage;"
CHANGE = "ALTER TABLE stage ALTER COLUMN amount TYPE numeric(24,3);"
RESTORE = "ALTER TABLE stage ALTER COLUMN amount TYPE numeric(24,6);"
WIDEN = "GRANT UPDATE ON stage TO transfer_writer;"
NARROW = "REVOKE UPDATE ON stage FROM transfer_writer;"
DRIFT = "UPDATE items SET label='changed' WHERE id=5;"
UNDO = "UPDATE items SET label='a' WHERE id=5;"
