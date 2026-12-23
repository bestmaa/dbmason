use super::{Request, authorize, json};
use crate::features::connections::grants::Inventory;
use openssl::sha::sha256;
pub fn digest(
    token: &str,
    session: &authorize::Session,
    ip: std::net::IpAddr,
    r: &Request,
    state: &Inventory,
) -> [u8; 32] {
    let fields = json!([
        "table-grant",
        token,
        session.actor,
        session.engine,
        ip,
        r.connection.id,
        r.connection.revision,
        r.change,
        state.stamp,
        state.current,
        state.broader,
        state.dependencies
    ]);
    sha256(fields.to_string().as_bytes())
}
