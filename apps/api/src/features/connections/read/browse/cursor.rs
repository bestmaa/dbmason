mod next;
use super::{Error, Op, Result, Search, Term};
impl Search {
    pub(super) fn seek(&self, after: &[Option<String>]) -> Result<Vec<Vec<Term>>> {
        if after.len() != self.order.len() {
            return Err(Error::Invalid);
        }
        let mut prefix = Vec::<Term>::new();
        let mut branches = Vec::new();
        for ((field, desc), value) in self.order.iter().zip(after) {
            let term = |op, value| Term { field: field.clone(), op, value };
            if let Some(v) = value {
                let text = field.kind.checked(v)?;
                let cmp = if *desc { Op::Lt } else { Op::Gt };
                for t in [term(cmp, text.clone()), term(Op::IsNull, String::new())] {
                    let mut branch = prefix.clone();
                    branch.push(t);
                    branches.push(branch);
                }
                prefix.push(term(Op::Eq, text));
            } else {
                prefix.push(term(Op::IsNull, String::new()));
            }
        }
        (!branches.is_empty()).then_some(branches).ok_or(Error::Invalid)
    }
}
