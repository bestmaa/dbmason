mod mysql;
mod postgresql;
use crate::shared::App;
use axum::http::StatusCode;
use serde::Serialize;
#[derive(Serialize)]
pub struct Inventory {
    database: String,
    relations: Vec<(String, String, String)>,
    truncated: bool,
}
type Rows = Vec<(String, String, String)>;
pub async fn read(app: &App, engine: &str) -> Result<Inventory, StatusCode> {
    let _permit = app.slots.try_acquire().map_err(|_| StatusCode::TOO_MANY_REQUESTS)?;
    let (target, rows) = match engine {
        "postgresql" => (&app.postgres, postgresql::list(&app.postgres).await),
        "mysql" => (&app.mysql, mysql::list(&app.mysql).await),
        _ => return Err(StatusCode::NOT_FOUND),
    };
    let mut relations = rows.map_err(|_| StatusCode::BAD_GATEWAY)?;
    let truncated = relations.len() > 100;
    relations.truncate(100);
    Ok(Inventory { database: target.database.clone(), relations, truncated })
}
