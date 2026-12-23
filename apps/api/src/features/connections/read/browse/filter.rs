use super::{Error, Field, Kind, Op, Result, Term, input::Filter};
impl Filter {
    pub(super) fn append(&self, fields: &[Field], out: &mut Vec<Term>) -> Result<()> {
        let f = Field::find(fields, &self.field)?;
        let mut add = |op, value| out.push(Term { field: f.clone(), op, value });
        let op = self.op;
        match (op, self.values.as_slice()) {
            (Op::IsNull | Op::NotNull, []) => add(op, String::new()),
            (Op::Day, [d]) if f.kind == Kind::Instant => {
                let date = Kind::Date.checked(d)?;
                add(Op::Gte, format!("{date} 00:00:00"));
                add(Op::Lte, format!("{date} 23:59:59.999999"));
            }
            (Op::Between, [lo, hi]) if f.kind != Kind::Text => {
                add(Op::Gte, f.kind.checked(lo)?);
                add(Op::Lte, f.kind.checked(hi)?);
            }
            (Op::Contains, [v]) if f.kind == Kind::Text && !v.is_empty() => add(op, f.kind.checked(v)?),
            (Op::Eq | Op::Ne, [v]) => add(op, f.kind.checked(v)?),
            (Op::Lt | Op::Lte | Op::Gt | Op::Gte, [v]) if f.kind != Kind::Text => add(op, f.kind.checked(v)?),
            _ => return Err(Error::Invalid),
        }
        Ok(())
    }
}
