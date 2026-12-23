use super::{Db, Error, Result, Row, Step, query_as};
impl Step {
    pub fn privilege(&self) -> String {
        format!("{:?}", self.right).to_ascii_uppercase()
    }
}
pub async fn read(db: &mut Db, subject: &str, s: &Step) -> Result<Row> {
    let scope = serde_json::to_value(s.scope).map_err(|_| Error::Invalid)?;
    let (identity, revision, direct, broader) = query_as(include_str!("state.sql"))
        .bind(subject)
        .bind(scope.as_str().ok_or(Error::Invalid)?)
        .bind(&s.schema)
        .bind(&s.object)
        .bind(&s.creator)
        .bind(s.privilege())
        .fetch_optional(db)
        .await?
        .ok_or(Error::Forbidden)?;
    Ok(Row { identity, revision, direct, broader })
}
