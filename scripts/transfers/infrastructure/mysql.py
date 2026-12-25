"""MySQL 8.4 transfer adapter."""
import re

from model import MAX_CELL, MAX_ROWS, name, require


def client(database, user):
    return (["mysql", "--no-defaults", "--no-login-paths", "--protocol=socket",
             "--default-character-set=utf8mb4", "--skip-reconnect", "--batch", "--raw",
             "--skip-column-names", "--user=" + user, "--database=" + database], "MYSQL_PWD")


def table_name(schema, table):
    return f"`{schema}`.`{table}`"


SETTINGS = """SET SESSION time_zone='+00:00',sql_mode='STRICT_ALL_TABLES,NO_ZERO_DATE,NO_ZERO_IN_DATE',
max_execution_time=5000,lock_wait_timeout=1,innodb_lock_wait_timeout=1;
"""


def describe(execute, user, database, schema, table, writing):
    target = table_name(schema, table)
    rows = execute(SETTINGS + f"""
START TRANSACTION READ ONLY;
SHOW GRANTS;
SELECT c.COLUMN_NAME,c.COLUMN_TYPE,c.IS_NULLABLE,c.COLUMN_KEY,c.EXTRA,
       coalesce(c.COLLATION_NAME,'-'),coalesce(c.CHARACTER_SET_NAME,'-')
FROM information_schema.columns c JOIN information_schema.tables t
 USING (TABLE_SCHEMA,TABLE_NAME)
WHERE c.TABLE_SCHEMA='{database}' AND c.TABLE_NAME='{table}'
 AND CURRENT_USER()='{user}@localhost' AND CURRENT_ROLE()='NONE'
 AND @@lower_case_table_names=0 AND t.ENGINE='InnoDB' AND t.TABLE_TYPE='BASE TABLE'
ORDER BY c.ORDINAL_POSITION LIMIT 9;
ROLLBACK;""")
    principal = f"`{user}`@`localhost`"
    rights = "SELECT, INSERT" if writing else "SELECT"
    require(rows[:2] == [[f"GRANT USAGE ON *.* TO {principal}"],
                         [f"GRANT {rights} ON {target} TO {principal}"]]
            and 1 <= len(rows[2:]) <= 8 and all(len(row) == 7 for row in rows[2:]),
            "unsupported-schema-or-access")
    fields = {}
    for column, sql, nullable, key, extra, collation, charset in rows[2:]:
        kind = {"blob": "binary", "timestamp(6)": "instant"}.get(sql, sql)
        require(re.fullmatch(r"bigint|instant|binary|decimal\(\d+,\d+\)|varchar\(\d+\)", kind)
                and extra in ("", "auto_increment") and charset in ("-", "utf8mb4"), "incompatible-type")
        fields[name(column)] = dict(type=kind, nullable=nullable == "YES", key=key == "PRI",
                                    generated=bool(extra), collation=collation if collation != "-" else None)
    return fields


def read(table, names, fields):
    expressions = []
    for column, field in zip(names, fields):
        cell = f"`{column}`"
        if field["type"] == "instant":
            cell = f"DATE_FORMAT({cell},'%Y-%m-%d %H:%i:%s.%f')"
        if field["type"] != "binary":
            cell = f"CAST({cell} AS CHAR CHARACTER SET utf8mb4)"
        expressions.append(f"COALESCE(IF(OCTET_LENGTH({cell})>{MAX_CELL},'!',HEX({cell})),'-')")
    return SETTINGS + f"""START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY;
SELECT {','.join(expressions)} FROM {table} ORDER BY `{names[0]}` LIMIT {MAX_ROWS + 1};
SELECT 'complete';
ROLLBACK;"""


def literal(cell, field):
    if cell is None:
        return "NULL"
    value = f"UNHEX('{cell}')"
    return value if field["type"] == "binary" else f"CONVERT({value} USING utf8mb4)"


def insert(table, names, fields, rows):
    columns = ",".join(f"`{column}`" for column in names)
    values = ["(" + ",".join(map(literal, row, fields)) + ")" for row in rows]
    return SETTINGS + f"START TRANSACTION; INSERT INTO {table} ({columns}) VALUES {','.join(values)}; COMMIT;"
