use super::{Db, Error, Request, Result, pg_check, pg_configure, pg_writer};
pub async fn configure(tx: &mut Db, r: &Request) -> Result<()> {
    sqlx::query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED").execute(&mut *tx).await?;
    if r.confirm.is_none() {
        pg_configure(tx).await?;
        pg_check(tx, &r.user, &r.database, true).await.map_err(|_| Error::Forbidden)?;
    } else {
        for sql in [
            "SET LOCAL search_path=pg_catalog",
            "SET LOCAL row_security=on",
            "SET LOCAL lock_timeout='1s'",
            "SET LOCAL statement_timeout='4s'",
            "SET LOCAL idle_in_transaction_session_timeout='8s'",
        ] {
            sqlx::query(sql).execute(&mut *tx).await?;
        }
        pg_writer(tx, &r.user, &r.database).await.map_err(|_| Error::Forbidden)?;
    }
    Ok(())
}
