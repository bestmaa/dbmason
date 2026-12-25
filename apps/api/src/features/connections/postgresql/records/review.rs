use super::{BTreeMap, Db, Duplicates, Operation, Request, Result, Table, json, status};
mod proof;
pub use proof::{Review, digest, preview, verified};
pub async fn collect(tx: &mut Db, table: &Table, r: &Request) -> Result<Review> {
    let mut seen = BTreeMap::new();
    let (mut before, mut versions, mut results) = (Vec::new(), Vec::new(), Vec::new());
    let skip = r.duplicates == Duplicates::SkipExact;
    for row in &r.rows {
        if !table.valid(row, r.operation == Operation::Delete) {
            results.push("invalid");
            before.push(None);
            versions.push(None);
            continue;
        }
        let (data, version) = table.load(tx, row, false).await?.unzip();
        let status = if let Some(first) = seen.get(&table.key(row)) {
            if skip && *first == row { "skipped" } else { "conflict" }
        } else {
            seen.insert(table.key(row), row);
            status::classify(r.operation, &data, row, skip)
        };
        results.push(status);
        before.push(data);
        versions.push(version);
    }
    let output = json!({"status":"blocked","keys":table.keys,"before":before,"results":results});
    Ok(Review { output, versions, results })
}
