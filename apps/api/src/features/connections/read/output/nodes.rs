use super::{Output, Result, Value};
impl Output {
    pub fn nodes(rows: Vec<(String, String)>) -> Result<Value> {
        let mut out = Self::new(vec!["name".into(), "kind".into()], 100);
        for (name, kind) in rows {
            if !out.push(vec![Some(name), Some(kind)])? {
                break;
            }
        }
        out.finish()
    }
}
