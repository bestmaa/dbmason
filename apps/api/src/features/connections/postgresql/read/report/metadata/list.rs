use super::super::{Db, Output, ReportSource, Result, Value, browse::Kind};
use super::{LIMIT, verify};

pub async fn fields(db: &mut Db, source: &ReportSource) -> Result<Value> {
    let visible = verify::read(db, source).await?;
    let mut output = Output::new(vec!["column".into(), "type".into()], LIMIT);
    for (name, data_type, _, _) in visible {
        let label = match Kind::from_type(&data_type) {
            Kind::Text => "text",
            Kind::Number => "number",
            Kind::Date => "date",
            Kind::Instant => "instant",
            Kind::Other => "other",
        };
        if !output.push(vec![Some(name), Some(label.into())])? {
            break;
        }
    }
    output.finish()
}
