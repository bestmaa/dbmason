mod projection;
use super::super::{Connection, Db, Plan, Result};

pub(super) async fn names(db: &mut Db, p: &Plan) -> Result<Vec<String>> {
    // An inaccessible underlying view must not poison the outer read transaction.
    let mut tx = db.begin().await?;
    let result = projection::read(&mut tx, p).await;
    tx.rollback().await?;
    result
}
