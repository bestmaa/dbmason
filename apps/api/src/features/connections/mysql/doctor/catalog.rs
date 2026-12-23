mod evidence;
type Db = MySqlConnection;
use super::{MySqlConnection, Report, Status, privileges, query_as};
pub async fn read(out: &mut Report, db: &mut Db, user: &str, host: &str, name: &str) -> sqlx::Result<()> {
    let (writable, known): (i64, i64) = query_as(
        "SELECT CAST(NOT (@@global.read_only OR @@session.transaction_read_only) AS SIGNED),
 CAST(CURRENT_ROLE()='NONE' AND @@global.partial_revokes=0 AND @@global.lower_case_table_names=0 AS SIGNED)",
    )
    .fetch_one(&mut *db)
    .await?;
    out.writable = (writable == 1).into();
    let rights = evidence::find(db, user, host, name).await?;
    if let Some(rights) = rights.filter(|_| known == 1) {
        out.metadata = Status::Passed;
        let has = |key: &str| rights.iter().any(|r| r == key).into();
        out.create_table = has("CREATE");
        out.alter = has("ALTER");
        out.insert = has("INSERT");
        out.index = has("INDEX");
        out.migration = Status::all(&[out.writable, out.create_table, out.alter, out.insert, out.index]);
    } else {
        out.issue = "metadata";
    }
    Ok(())
}
