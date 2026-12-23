use super::{Plan, Request, Secret};

pub struct Session<'a> {
    pub request: &'a Request,
    pub admin: &'a Secret,
    pub reader: Secret,
    pub ip: std::net::IpAddr,
    pub plan: Option<Plan>,
}
