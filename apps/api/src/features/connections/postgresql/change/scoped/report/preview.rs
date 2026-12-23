use super::{Inventory, Request, Value, json};
impl Inventory {
    pub fn changed(&self, r: &Request) -> bool {
        self.rows.iter().zip(&r.steps).any(|(row, s)| row.direct != s.wanted())
    }

    pub fn preview(&self, r: &Request, proof: Option<String>) -> Value {
        let status = if proof.is_some() { "preview" } else { "noop" };
        let rows = self
            .rows
            .iter()
            .zip(&r.steps)
            .map(|(row, s)| {
                let outcome = if row.direct == s.wanted() { "skipped" } else { "pending" };
                json!({"outcome":outcome,"public":row.broader,"direct":row.direct})
            })
            .collect::<Vec<_>>();
        json!({"status":status,"rows":rows,"proof":proof,"create":r.create()})
    }
}
