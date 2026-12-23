mod connect;
use super::configure;
use sqlx::{Connection, query};
use std::time::Instant;
#[tokio::test]
#[ignore = "isolated workspace fixture"]
async fn workspace_protocol() -> sqlx::Result<()> {
    let mut db = connect::open().await?;
    for (statement, expected) in [
        ("SELECT 1; SELECT 2", "42601"),
        ("UPDATE public.read_items SET label='changed' WHERE id=1", "25006"),
        ("SELECT pg_sleep(8) FROM public.read_items LIMIT 1", "57014"),
    ] {
        let mut tx = db.begin().await?;
        configure(&mut tx).await?;
        let start = Instant::now();
        let result = query(statement).persistent(false).execute(&mut *tx).await;
        tx.rollback().await?;
        let failure = result.expect_err("statement should be denied or timed out");
        let db_error = failure.as_database_error().expect("expected server error");
        assert_eq!(db_error.code().as_deref(), Some(expected));
        if statement.contains("(8)") {
            assert!((4.5..7.0).contains(&start.elapsed().as_secs_f32()));
        }
    }
    Ok(())
}
