mod kind;
use super::{Error, inventory::inventory};
use crate::shared::App;
use axum::{
    Json,
    extract::{Path, State},
    http::HeaderMap,
};
use serde::Serialize;
#[derive(Serialize)]
pub struct Inventory {
    database: String,
    relations: Vec<(String, String, String)>,
    truncated: bool,
}

pub async fn pilot(
    app: State<App>,
    headers: HeaderMap,
    Path(engine): Path<String>,
) -> Result<Json<Inventory>, Error> {
    let Json(data) = inventory(app, headers, Path((engine, "catalog".into()))).await?;
    let relations = data
        .relations
        .into_iter()
        .filter_map(|row| Some((row.schema, row.name, kind::convert(&row.kind)?)))
        .collect();
    Ok(Json(Inventory { database: data.database, relations, truncated: data.truncated }))
}
