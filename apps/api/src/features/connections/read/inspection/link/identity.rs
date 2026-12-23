use super::{Pair, Plan};
use sha2::{Digest, Sha256};
pub fn id(p: &Plan, pairs: &[Pair]) -> String {
    let (name, schema, table, ..) = &pairs[0];
    let mut hash = Sha256::new();
    for part in
        [&p.schema, &p.table, name, schema, table].into_iter().chain(pairs.iter().flat_map(|r| [&r.3, &r.4]))
    {
        hash.update(part);
        hash.update([0]);
    }
    hex::encode(&hash.finalize()[..16])
}
