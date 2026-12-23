use super::{Binding, Profile, Value, json};
impl Binding {
    pub(super) fn steps(&self, p: Profile, engine: &str) -> Value {
        let mut output = Vec::new();
        for (scope, right) in p.rights {
            let future = scope.starts_with("future");
            if future && self.creator.is_empty() || scope == "sequence" && self.sequence.is_empty() {
                continue;
            }
            let object = match scope {
                "table" => self.table.as_str(),
                "sequence" => &self.sequence,
                _ => "",
            };
            let mut step = json!({"scope":scope,"right":right,"operation":"grant","object":object});
            if engine == "mysql" {
                step["column"] = "".into();
            } else {
                step["schema"] = if scope == "database" { "" } else { &self.schema }.into();
                step["creator"] = if future { &self.creator } else { "" }.into();
            }
            output.push(step);
        }
        Value::Array(output)
    }
}
