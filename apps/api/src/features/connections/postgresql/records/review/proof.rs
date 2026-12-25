use super::super::{Context, IpAddr, Result, Table, Value, confirmations, json};
pub struct Review {
    pub output: Value,
    pub versions: Vec<Option<String>>,
    pub results: Vec<&'static str>,
}
pub fn digest(
    ctx: &Context<'_>,
    ip: IpAddr,
    table: &Table,
    versions: Vec<Option<String>>,
    output: &Value,
) -> [u8; 32] {
    let state = json!(["record-change-v1", ctx.token, ip, ctx.request, table.columns, versions, output]);
    openssl::sha::sha256(state.to_string().as_bytes())
}
pub fn verified(mut output: Value, results: Vec<&str>) -> Result<Value> {
    output["status"] = json!("verified");
    output["results"] = json!(results);
    Ok(output)
}
pub fn preview(mut output: Value, digest: [u8; 32]) -> Result<Value> {
    output["status"] = json!("preview");
    output["proof"] = json!(confirmations::review(digest, None)?);
    Ok(output)
}
