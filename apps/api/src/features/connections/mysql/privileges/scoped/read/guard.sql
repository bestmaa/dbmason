WITH wanted AS (
 SELECT ? AS usr, ? AS h, ? AS db_name, ? AS kind, ? AS obj, ? AS col, ? AS priv, ? AS adding
)
SELECT CAST(JSON_ARRAY(@@server_uuid, CURRENT_USER(), @@global.partial_revokes,
                       t.TABLE_ID, c.ORDINAL_POSITION, c.COLUMN_TYPE, r.CREATED, r.LAST_ALTERED)
            AS CHAR CHARACTER SET utf8mb4)
FROM wanted w
JOIN mysql.user m ON BINARY CURRENT_USER()=BINARY CONCAT(m.User,'@',m.Host)
LEFT JOIN information_schema.innodb_tables t ON w.kind IN ('Table','Column')
  AND BINARY t.NAME=BINARY CONCAT(w.db_name,'/',w.obj)
LEFT JOIN information_schema.columns c ON w.kind='Column'
  AND BINARY c.TABLE_SCHEMA=BINARY w.db_name AND BINARY c.TABLE_NAME=BINARY w.obj
  AND BINARY c.COLUMN_NAME=BINARY w.col
LEFT JOIN information_schema.routines r ON w.kind IN ('Procedure','Function')
  AND BINARY r.ROUTINE_SCHEMA=BINARY w.db_name AND BINARY r.ROUTINE_NAME=BINARY w.obj
  AND r.ROUTINE_TYPE=UPPER(w.kind)
WHERE m.Grant_priv='Y' AND COALESCE(JSON_LENGTH(m.User_attributes,'$.Restrictions'),0)=0
  AND CASE w.priv WHEN 'SELECT' THEN m.Select_priv WHEN 'UPDATE' THEN m.Update_priv
      WHEN 'INSERT' THEN m.Insert_priv WHEN 'DELETE' THEN m.Delete_priv
      WHEN 'CREATE' THEN m.Create_priv WHEN 'ALTER' THEN m.Alter_priv WHEN 'INDEX' THEN m.Index_priv
      WHEN 'EXECUTE' THEN m.Execute_priv END='Y'
  AND (w.kind<>'Database' OR (@@global.partial_revokes=0 AND
       NOT FIND_IN_SET('NO_BACKSLASH_ESCAPES',@@session.sql_mode)))
  AND (w.kind NOT IN ('Procedure','Function') OR r.ROUTINE_NAME IS NOT NULL)
  AND (w.kind<>'Column' OR c.COLUMN_NAME IS NOT NULL)
  AND (w.kind NOT IN ('Table','Column') OR
       (t.TABLE_ID IS NOT NULL AND EXISTS(SELECT 1 FROM information_schema.tables v
         WHERE BINARY v.TABLE_SCHEMA=BINARY w.db_name AND BINARY v.TABLE_NAME=BINARY w.obj
         AND v.TABLE_TYPE='BASE TABLE' AND v.ENGINE='InnoDB')
       AND NOT EXISTS(SELECT 1 FROM information_schema.partitions p
         WHERE BINARY p.TABLE_SCHEMA=BINARY w.db_name AND BINARY p.TABLE_NAME=BINARY w.obj
         AND p.PARTITION_NAME IS NOT NULL)))
  AND (w.kind<>'Table' OR w.adding=1 OR NOT EXISTS(
       SELECT 1 FROM mysql.columns_priv cp WHERE BINARY cp.User=BINARY w.usr
       AND BINARY cp.Host=BINARY w.h AND BINARY cp.Db=BINARY w.db_name
       AND BINARY cp.Table_name=BINARY w.obj AND FIND_IN_SET(w.priv,UPPER(CAST(cp.Column_priv AS CHAR)))))
