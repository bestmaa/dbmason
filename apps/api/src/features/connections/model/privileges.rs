mod mysql;
mod postgres;
mod validate;
use super::Reference;
pub use mysql::Mysql;
pub use postgres::Postgres;
#[derive(serde::Deserialize)]
#[serde(untagged)]
pub enum Privileges {
    Postgres(Postgres),
    Mysql(Mysql),
}
impl Privileges {
    pub fn reference(&self) -> &Reference {
        match self {
            Self::Postgres(r) => &r.connection,
            Self::Mysql(r) => &r.connection,
        }
    }
    pub fn engine(&self) -> &'static str {
        match self {
            Self::Postgres(_) => "postgresql",
            Self::Mysql(_) => "mysql",
        }
    }
}
