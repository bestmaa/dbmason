#[cfg(test)]
mod protocol;
use sqlx::MySqlConnection as Db;
pub async fn configure(db: &mut Db) -> sqlx::Result<()> {
    for sql in [
        "SET SESSION max_execution_time=5000,lock_wait_timeout=1,innodb_lock_wait_timeout=1,
 tmp_table_size=4194304,max_heap_table_size=4194304",
        "SET TRANSACTION READ ONLY",
    ] {
        sqlx::query(sql).execute(&mut *db).await?;
    }
    Ok(())
}
pub mod grants;
pub use grants::check;
