use sqlx::{Connection, MySqlConnection, query_scalar};
use std::time::Instant;
pub async fn check(db: &mut MySqlConnection) -> sqlx::Result<()> {
    super::configure(db).await?;
    let mut tx = db.begin().await?;
    let start = Instant::now();
    let result = query_scalar::<_, i64>("SELECT SLEEP(8)").fetch_one(&mut *tx).await;
    tx.rollback().await?;
    match result {
        Ok(interrupted) => assert_eq!(interrupted, 1),
        Err(error) => assert_eq!(
            error
                .as_database_error()
                .and_then(|e| e.try_downcast_ref::<sqlx::mysql::MySqlDatabaseError>())
                .map(|e| e.number()),
            Some(3024)
        ),
    }
    assert!((4.5..7.0).contains(&start.elapsed().as_secs_f32()));
    Ok(())
}
