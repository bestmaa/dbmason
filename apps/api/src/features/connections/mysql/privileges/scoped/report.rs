mod classify;
use super::{Inventory, Request, Value, json};
impl Inventory {
    pub fn preview(&self, r: &Request, proof: Option<String>) -> Value {
        let status = if proof.is_some() { "preview" } else { "noop" };
        let mut rows = Vec::new();
        for s in &r.steps {
            let direct = self.direct(s);
            let outcome = if direct == s.wanted() { "unchanged" } else { "pending" };
            rows.push(json!({"outcome":outcome,"direct":direct,"broader":self.broader(s)}));
        }
        json!({"status":status,"rows":rows,"proof":proof})
    }
    pub fn report(&self, r: &Request, count: usize, fresh: Option<Self>) -> Value {
        let state = fresh.as_ref().filter(|v| self.same(v));
        let mut rows = Vec::new();
        for (i, s) in r.steps.iter().enumerate() {
            let direct = state.map(|v| v.direct(s));
            let broader = state.map(|v| v.broader(s));
            let outcome = classify::step(self.direct(s), s.wanted(), direct, i < count);
            rows.push(json!({"outcome":outcome,"direct":direct,"broader":broader}));
        }
        let status = classify::overall(&rows);
        json!({"status":status,"rows":rows,"proof":null})
    }
}

#[cfg(test)]
mod tests;
