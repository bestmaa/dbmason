use super::{PgConnection, Report, Request, Status, query_as};
type Evidence = (bool, bool, bool, bool, bool, bool);
pub async fn read(out: &mut Report, db: &mut PgConnection, r: &Request) -> sqlx::Result<()> {
    let (writable, create, exists, usage, tables, sequence): Evidence =
        query_as(include_str!("catalog.sql")).bind(&r.schema).bind(&r.sequence).fetch_one(db).await?;
    out.metadata = Status::Passed;
    out.writable = writable.into();
    out.create_schema = create.into();
    out.schema = exists.into();
    if exists {
        out.usage = usage.into();
        out.create_table = tables.into();
        if r.sequence.is_some() && usage {
            out.sequence = sequence.into();
        }
        out.migration = Status::all(&[out.usage, out.create_table, out.writable]);
    }
    Ok(())
}
