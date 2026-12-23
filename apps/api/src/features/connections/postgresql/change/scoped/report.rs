mod preview;
mod status;
use super::{Inventory, Request, Row, Value, json};
impl Inventory {
    pub fn report(&self, r: &Request, sent: Option<usize>, after: Option<Self>) -> Value {
        let mut rows = Vec::new();
        for (i, row) in self.rows.iter().enumerate() {
            let current = after.as_ref().and_then(|a| a.rows.get(i)).filter(|v| v.identity == row.identity);
            let outcome = row.status(current, r.steps[i].wanted(), sent.map(|n| i < n));
            let public = current.map(|v| v.broader);
            let direct = current.map(|v| v.direct);
            rows.push(json!({"outcome":outcome,"public":public,"direct":direct}));
        }
        let status = status::overall(&rows);
        json!({"status":status,"rows":rows,"proof":null,"create":r.create()})
    }
}
