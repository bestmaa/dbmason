mod assemble;
use super::{Column, Plan, Report, contains};
pub type IndexPart = (String, String, String, String, i64, i64, i64);
#[derive(serde::Serialize)]
pub struct Index {
    name: String,
    kind: String,
    method: String,
    fields: Vec<String>,
    included: Vec<String>,
}
impl Index {
    fn new(group: &[IndexPart]) -> Self {
        let (name, kind, method, _, _, _, keys) = &group[0];
        let mut fields: Vec<_> = group.iter().map(|r| r.3.clone()).collect();
        let included = fields.split_off(*keys as usize);
        Self { name: name.clone(), kind: kind.clone(), method: method.clone(), fields, included }
    }
}
