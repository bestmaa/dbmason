use super::{Error, Output, Result, Value};
impl Output {
    pub fn metadata(links: bool, rows: Vec<(String, String, String, String)>) -> Result<Value> {
        if !links && rows.is_empty() {
            return Err(Error::Forbidden);
        }
        let titles = if links {
            ["Column", "Namespace", "Table", "References"]
        } else {
            ["Column", "Type", "Nullable", "Position"]
        };
        let mut output = Self::new(titles.into_iter().map(String::from).collect(), 200);
        for (a, b, c, d) in rows {
            if !output.push(vec![Some(a), Some(b), Some(c), Some(d)])? {
                break;
            }
        }
        output.finish()
    }
}
