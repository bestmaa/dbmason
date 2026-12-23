WITH target AS (
    SELECT ? AS User, ? AS Host, ? AS db_name, ? AS tbl, ? AS col, ? AS routine_name, ? AS kind
)
SELECT CAST(JSON_OBJECT(
    'visibleTable', EXISTS(SELECT 1 FROM information_schema.tables v
        WHERE BINARY v.TABLE_SCHEMA=BINARY u.db_name AND BINARY v.TABLE_NAME=BINARY u.tbl
        AND v.TABLE_TYPE='BASE TABLE'),
    'anyTable', EXISTS(SELECT 1 FROM mysql.tables_priv t
    WHERE BINARY t.User=BINARY u.User AND BINARY t.Host=BINARY u.Host AND BINARY t.Db=BINARY u.db_name AND t.Table_priv<>''),
    'anyColumn', EXISTS(SELECT 1 FROM mysql.columns_priv c
    WHERE BINARY c.User=BINARY u.User AND BINARY c.Host=BINARY u.Host AND BINARY c.Db=BINARY u.db_name),
    'anyRoutine', EXISTS(SELECT 1 FROM mysql.procs_priv p
    WHERE BINARY p.User=BINARY u.User AND BINARY p.Host=BINARY u.Host AND BINARY p.Db=BINARY u.db_name),
    'table', COALESCE((SELECT UPPER(CAST(t.Table_priv AS CHAR)) FROM mysql.tables_priv t
    WHERE BINARY t.User=BINARY u.User AND BINARY t.Host=BINARY u.Host AND BINARY t.Db=BINARY u.db_name
      AND BINARY t.Table_name=BINARY u.tbl),''),
    'column', COALESCE((SELECT UPPER(CAST(c.Column_priv AS CHAR)) FROM mysql.columns_priv c
    WHERE BINARY c.User=BINARY u.User AND BINARY c.Host=BINARY u.Host AND BINARY c.Db=BINARY u.db_name
      AND BINARY c.Table_name=BINARY u.tbl AND BINARY LOWER(c.Column_name)=BINARY LOWER(CONVERT(u.col USING utf8mb4))),''),
    'routine', COALESCE((SELECT UPPER(CAST(p.Proc_priv AS CHAR)) FROM mysql.procs_priv p
    WHERE BINARY p.User=BINARY u.User AND BINARY p.Host=BINARY u.Host AND BINARY p.Db=BINARY u.db_name
      AND BINARY LOWER(p.Routine_name)=BINARY LOWER(CONVERT(u.routine_name USING utf8mb4)) AND p.Routine_type=u.kind),'')
) AS CHAR CHARACTER SET utf8mb4) FROM target u
