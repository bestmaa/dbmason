use super::{Error, Plan, Request, Result, Secret, Session, Value, mysql, network, postgresql};
pub async fn run(engine: &str, r: &Request, admin: &Secret) -> Result<Value> {
    let plan = Plan::from_request(r, engine == "postgresql")?;
    let mut target = admin.target.clone();
    target.username.clone_from(&r.user);
    target.database.clone_from(&r.database);
    let ip = network::resolve(&target.host, target.port).await?;
    let reader = Secret { target, password: r.password.clone() };
    let session = Session { request: r, admin, reader, ip, plan };
    match engine {
        "postgresql" => postgresql::read::run(&session).await,
        "mysql" => mysql::read::run(&session).await,
        _ => Err(Error::Invalid),
    }
}
