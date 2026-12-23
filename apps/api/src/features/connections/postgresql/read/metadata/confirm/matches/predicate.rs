use super::{Record, quote};
pub fn build<'a>(tests: &mut Vec<String>, r: &'a Record, key: Option<String>) -> Vec<&'a str> {
    let mut args = Vec::new();
    for (i, name) in r.columns.iter().enumerate() {
        let field = quote(name);
        let Some(value) = r.values[i].as_deref() else {
            tests.push(format!("dst.{field} IS NULL"));
            continue;
        };
        let text = format!("dst.{field}::text");
        if key.as_ref() == Some(name) && value.parse::<i64>().is_ok() {
            args.push(value);
            tests.push(format!("dst.{field} = ${}::text::bigint", args.len()));
        }
        let clipped = r.clipped.contains(&i);
        let size = if clipped { 1024 } else { 1025 };
        if clipped {
            tests.push(format!("CHAR_LENGTH(SUBSTRING({text},1,1025))>1024"));
        }
        args.push(value);
        tests.push(format!("pg_catalog.substr({text},1,{size}) COLLATE \"C\" = ${}::text", args.len()));
    }
    args
}
