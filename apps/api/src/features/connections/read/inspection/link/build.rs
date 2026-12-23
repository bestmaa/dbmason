use super::{Column, Link, Pair, Plan, contains};
impl Link {
    pub(super) fn build(p: &Plan, visible: &[Column], pairs: &[Pair]) -> Option<Self> {
        let (name, schema, table, ..) = pairs.first()?;
        if pairs.len() > 32
            || !Plan::publishable(name)
            || pairs.iter().enumerate().any(|(i, r)| {
                r.1 != *schema
                    || r.2 != *table
                    || r.5 != i as i64 + 1
                    || r.6 != pairs.len() as i64
                    || !contains(visible, &r.3)
            })
        {
            return None;
        }
        let (source, target) = pairs.iter().map(|r| (r.3.clone(), r.4.clone())).unzip();
        Some(Self {
            id: super::identity::id(p, pairs),
            name: name.clone(),
            schema: schema.clone(),
            table: table.clone(),
            source,
            target,
        })
    }
}
