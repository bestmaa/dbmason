#[cfg(test)]
mod protocol;
use sqlx::PgConnection as Db;
pub async fn configure(db: &mut Db) -> sqlx::Result<()> {
    for sql in [
        "SET TRANSACTION READ ONLY",
        "SET LOCAL search_path=pg_catalog",
        "SET LOCAL row_security=on",
        "SET LOCAL statement_timeout='5s'",
        "SET LOCAL lock_timeout='1s'",
        "SET LOCAL idle_in_transaction_session_timeout='8s'",
        "SET LOCAL work_mem='4MB'",
    ] {
        sqlx::query(sql).execute(&mut *db).await?;
    }
    Ok(())
}
mod verify;
pub use verify::{check, writer};
