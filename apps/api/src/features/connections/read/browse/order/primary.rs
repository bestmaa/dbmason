use super::{Field, Kind};
pub(super) fn append(fields: &[Field], keys: &[String], order: &mut Vec<(Field, bool)>) -> bool {
    let primary: Vec<_> = keys
        .iter()
        .filter_map(|name| fields.iter().find(|f| &f.name == name && f.kind != Kind::Other))
        .collect();
    let stable = !keys.is_empty() && keys.len() <= 4 && primary.len() == keys.len();
    if stable {
        for f in primary {
            if !order.iter().any(|(by, _)| by.id == f.id) {
                order.push((f.clone(), false))
            }
        }
    }
    stable
}
