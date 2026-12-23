use super::{Db, Error, MATCH, Result, Session};
use sqlx::{AssertSqlSafe, query_as, query_scalar};

pub(super) async fn pid(db: &mut Db, ctx: &Session<'_>) -> Result<i32> {
    let (pid, current, session, database): (i32, String, String, String) =
        query_as("SELECT pg_backend_pid(),current_user::text,session_user::text,current_database()::text")
            .fetch_one(db)
            .await?;
    if current != ctx.request.user || session != current || database != ctx.request.database {
        return Err(Error::Forbidden);
    }
    Ok(pid)
}

pub(super) async fn verify(db: &mut Db, pid: i32, marker: &str) -> Result<bool> {
    // Establish the exact backend identity and termination authority before the read.
    let sql = format!(
        "SELECT pg_catalog.has_function_privilege('pg_catalog.pg_terminate_backend(integer,bigint)','EXECUTE')
         AND EXISTS(SELECT FROM pg_catalog.pg_stat_activity WHERE {MATCH})"
    );
    Ok(query_scalar(AssertSqlSafe(sql)).bind(pid).bind(marker).fetch_one(db).await?)
}
