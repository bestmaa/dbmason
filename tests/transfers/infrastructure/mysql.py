def setup(reader, password):
    role = "transfer_reader" if reader else "transfer_writer"
    table = "items" if reader else "stage"
    key = "id bigint AUTO_INCREMENT" if reader else "item_key bigint"
    rights = "SELECT" if reader else "SELECT,INSERT"
    collation = "utf8mb4_bin" if reader else "utf8mb4_0900_ai_ci"
    ddl = f"""
    CREATE USER '{role}'@'localhost' IDENTIFIED BY '{password}';
    CREATE TABLE {table} ({key} PRIMARY KEY, amount decimal(24,6),
      label varchar(80) CHARACTER SET utf8mb4 COLLATE {collation}, raw blob, happened timestamp(6) NULL);
    GRANT {rights} ON dbmason.{table} TO '{role}'@'localhost';"""
    if reader:
        ddl += """
        SET NAMES utf8mb4;
        SET time_zone='+05:30';
        INSERT INTO items (amount,label,raw,happened) VALUES
          (999999999999999999.000001,'雪❄️🙂',UNHEX('00ff09'),'2026-01-31 16:31:10.123456'),
          (NULL,NULL,NULL,NULL),(-0.100000,'',UNHEX(''),'2024-05-03 15:35:06'),
          (0,'A',NULL,NULL),(1.23,'a',NULL,NULL);"""
    return ddl


SOURCE = "SELECT id,amount,hex(label),hex(raw),happened FROM items ORDER BY id;"
GRANTS = "SHOW GRANTS FOR 'transfer_writer'@'localhost';"
CORRUPT = "UPDATE stage SET label='changed' WHERE item_key=3;"
RESET = "TRUNCATE stage;"
CHANGE = "ALTER TABLE stage MODIFY amount decimal(24,3);"
RESTORE = "ALTER TABLE stage MODIFY amount decimal(24,6);"
WIDEN = "GRANT UPDATE ON dbmason.stage TO 'transfer_writer'@'localhost';"
NARROW = "REVOKE UPDATE ON dbmason.stage FROM 'transfer_writer'@'localhost';"
DRIFT = "UPDATE items SET label='changed' WHERE id=5;"
UNDO = "UPDATE items SET label='a' WHERE id=5;"
