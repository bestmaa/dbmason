use super::{Column, Report, Result, Value};
pub type Attribute = (String, String, String, String);
impl Report {
    pub fn describe(mut self, visible: Vec<Column>, details: Vec<Attribute>) -> Result<Value> {
        self.columns_incomplete = visible.len() > 200 || details.len() != visible.len();
        self.policy = details.first().map_or("Unavailable".into(), |d| d.3.clone());
        self.kind = match self.policy.as_str() {
            "Heap" | "InnoDB" => "Table",
            "Unavailable" => "Unavailable",
            _ => "View",
        }
        .into();
        let mut rows = Vec::new();
        for (name, ty, nullable, pos) in visible.into_iter().take(200) {
            let (format, default) = match details.iter().find(|d| d.0 == name) {
                Some(d) => (d.1.clone(), d.2.clone()),
                None => {
                    self.columns_incomplete = true;
                    (ty, "Unavailable".into())
                }
            };
            rows.push(vec![name, format, nullable, pos, default]);
        }
        self.finish(rows)
    }
}
