use super::{Params, Row, Table, quote};
impl Table {
    pub(super) fn params<'a>(&self, row: &'a Row) -> Params<'a> {
        let mut args = vec![];
        let mut insert = vec![];
        let mut filters = vec![];
        let mut updates = vec![];
        for c in &self.columns {
            if let Some(value) = row.get(&c.0) {
                args.push(value);
                let cast = if c.1 == 23 { "::int4" } else { "" };
                let param = format!("${}::text{cast}", args.len());
                let pair = format!("{}={param}", quote(&c.0));
                insert.push(param);
                if c.3 { filters.push(pair) } else { updates.push(pair) }
            }
        }
        (args, insert, filters, updates)
    }
}
