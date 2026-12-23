WITH wanted AS (SELECT ? AS account_name, ? AS account_host, ? AS db_name, ? AS tbl, ? AS privilege_name)
SELECT CAST(JSON_ARRAY(@@server_uuid,t.TABLE_ID,CURRENT_USER(),m.Grant_priv) AS CHAR CHARACTER SET utf8mb4)
FROM wanted w
JOIN information_schema.innodb_tables t ON BINARY t.NAME=BINARY CONCAT(w.db_name,'/',w.tbl)
JOIN mysql.user m ON BINARY CURRENT_USER()=BINARY CONCAT(m.User,'@',m.Host)
WHERE m.Grant_priv='Y' AND COALESCE(JSON_LENGTH(m.User_attributes,'$.Restrictions'),0)=0
  AND CASE w.privilege_name
      WHEN 'SELECT' THEN m.Select_priv WHEN 'UPDATE' THEN m.Update_priv
      WHEN 'INSERT' THEN m.Insert_priv WHEN 'DELETE' THEN m.Delete_priv END='Y'
  AND NOT EXISTS(SELECT 1 FROM mysql.columns_priv cp
     WHERE BINARY cp.User=BINARY w.account_name AND BINARY cp.Host=BINARY w.account_host
       AND BINARY cp.Db=BINARY w.db_name AND BINARY cp.Table_name=BINARY w.tbl)
  AND NOT EXISTS(SELECT 1 FROM information_schema.partitions p
     WHERE BINARY p.TABLE_SCHEMA=BINARY w.db_name AND BINARY p.TABLE_NAME=BINARY w.tbl
       AND p.PARTITION_NAME IS NOT NULL)
