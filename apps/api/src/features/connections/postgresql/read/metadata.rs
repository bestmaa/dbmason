mod confirm;
mod describe;
mod links;
mod related;
mod statement;
use super::{
    Db, Operation, Output, Plan, Result, Value, columns, inspection::Report, query::quote, query_as,
};
fn qualified(p: &Plan) -> String {
    format!("{}.{}", quote(&p.schema), quote(&p.table))
}
pub async fn run(db: &mut Db, p: &Plan, operation: &Operation) -> Result<Value> {
    let visible = columns::locked(db, p, &qualified(p)).await?;
    if let Operation::Confirm(record) = operation {
        return confirm::run(db, p, visible, record).await;
    }
    if matches!(operation, Operation::Structure { .. }) {
        return Output::metadata(false, visible);
    }
    let report = links::load(db, p, &visible).await?;
    if let Operation::Related { relation, .. } = operation {
        return related::run(db, p, report, relation).await;
    }
    if matches!(operation, Operation::Relationships { .. }) {
        return report.legacy();
    }
    describe::run(db, p, report, visible).await
}
