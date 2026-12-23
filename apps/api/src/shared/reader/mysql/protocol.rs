mod connect;
use super::configure;
use sqlx::{Connection, query};
mod deadline;
#[tokio::test]
#[ignore = "isolated workspace fixture"]
async fn workspace_protocol() -> sqlx::Result<()> {
    let mut db = connect::open().await?;
    for (statement, expected) in
        [("SELECT 1; SELECT 2", "42000"), ("UPDATE read_items SET label='changed' WHERE id=1", "25006")]
    {
        configure(&mut db).await?;
        let mut tx = db.begin().await?;

        let result = query(statement).persistent(false).execute(&mut *tx).await;
        tx.rollback().await?;
        let failure = result.expect_err("statement should be denied or timed out");
        let db_error = failure.as_database_error().expect("expected server error");
        assert_eq!(db_error.code().as_deref(), Some(expected));
    }
    deadline::check(&mut db).await
}
