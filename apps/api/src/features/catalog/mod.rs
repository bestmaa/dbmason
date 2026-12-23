mod mysql;
mod postgresql;
mod registry;
mod types;
use crate::shared::App;
pub use registry::Command;
pub use types::{Catalog, Failure};

pub async fn read(app: &App, command: Command) -> Result<Catalog, Failure> {
    let _permit = app.inventory.try_acquire().map_err(|_| Failure::Busy)?;
    let (pg, my) = app.pilot.as_deref().ok_or(Failure::Unavailable)?;
    let (target, rows) = match command {
        Command::PostgresCatalog => (pg, postgresql::list(pg).await),
        Command::MysqlCatalog => (my, mysql::list(my).await),
    };
    let mut relations = rows?;
    let truncated = relations.len() > 100;
    relations.truncate(100);
    Ok(Catalog { database: target.database.clone(), relations, truncated })
}
