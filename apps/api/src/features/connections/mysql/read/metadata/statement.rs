use super::{
    super::{Output, inspection::Link},
    quote,
};
pub fn build(src: String, dest: String, link: &Link, out: &Output) -> String {
    let fields = out
        .names()
        .iter()
        .map(|n| format!("SUBSTRING(CAST(dst.{} AS CHAR CHARACTER SET utf8mb4),1,1025)", quote(n)))
        .collect::<Vec<_>>()
        .join(",");
    let pairs = link
        .target
        .iter()
        .zip(&link.source)
        .map(|(to, from)| format!("dst.{} = src.{}", quote(to), quote(from)))
        .collect::<Vec<_>>()
        .join(" AND ");
    let order = link.target.iter().map(|n| format!("dst.{}", quote(n))).collect::<Vec<_>>().join(",");
    format!(
        "SELECT {fields} FROM {dest} dst WHERE EXISTS (SELECT 1 FROM {src} src WHERE {pairs}) ORDER BY {order} LIMIT ? OFFSET ?"
    )
}
