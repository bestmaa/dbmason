use super::{Change, Db, Result, query_scalar};
pub async fn list(db: &mut Db, c: &Change) -> Result<Vec<String>> {
    let sql = "SELECT DISTINCT detail FROM (
 SELECT CONCAT('Database grant: ',Db) detail FROM mysql.db WHERE User=? AND Host=?
 UNION ALL SELECT CONCAT('Table grant: ',Db,'.',Table_name) FROM mysql.tables_priv WHERE User=? AND Host=?
 UNION ALL SELECT CONCAT('Column grant: ',Db,'.',Table_name,'.',Column_name) FROM mysql.columns_priv WHERE User=? AND Host=?
 UNION ALL SELECT CONCAT('Routine grant: ',Db,'.',Routine_name) FROM mysql.procs_priv WHERE User=? AND Host=?
 UNION ALL SELECT CONCAT('View owner: ',TABLE_SCHEMA,'.',TABLE_NAME) FROM information_schema.views WHERE DEFINER=?
 UNION ALL SELECT CONCAT('Routine owner: ',ROUTINE_SCHEMA,'.',ROUTINE_NAME) FROM information_schema.routines WHERE DEFINER=?
 UNION ALL SELECT CONCAT('Trigger owner: ',TRIGGER_SCHEMA,'.',TRIGGER_NAME) FROM information_schema.triggers WHERE DEFINER=?
 UNION ALL SELECT CONCAT('Event owner: ',EVENT_SCHEMA,'.',EVENT_NAME) FROM information_schema.events WHERE DEFINER=?
 ) details ORDER BY detail LIMIT 101";
    let id = format!("{}@{}", c.name, c.host.as_deref().unwrap_or_default());
    let mut check = query_scalar(sql);
    for _ in 0..4 {
        check = check.bind(&c.name).bind(&c.host)
    }
    for _ in 0..4 {
        check = check.bind(&id)
    }
    Ok(check.fetch_all(db).await?)
}
