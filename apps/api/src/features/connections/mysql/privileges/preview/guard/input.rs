use super::Mysql;
pub fn target(request: &super::super::Request) -> Mysql {
    let c = &request.change;
    Mysql {
        connection: request.connection.clone(),
        user: c.user.clone(),
        host: c.host.clone().unwrap_or_default(),
        database: c.database.clone(),
        table: c.table.clone(),
        column: String::new(),
        routine: String::new(),
        routine_type: "PROCEDURE".into(),
    }
}
