use super::{Db, Mysql, Value, decode, query_scalar};
const SQL: &str = include_str!("objects.sql");
pub async fn read(db: &mut Db, r: &Mysql) -> sqlx::Result<Value> {
    let text: String = query_scalar(SQL)
        .bind(&r.user)
        .bind(&r.host)
        .bind(&r.database)
        .bind(&r.table)
        .bind(&r.column)
        .bind(&r.routine)
        .bind(&r.routine_type)
        .fetch_one(db)
        .await?;
    decode(&text)
}
