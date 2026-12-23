use super::{Mysql, Privileges};
impl Privileges {
    pub fn valid(&self) -> bool {
        match self {
            Self::Postgres(r) => r.valid(),
            Self::Mysql(r) => r.valid(),
        }
    }
}
impl Mysql {
    pub fn valid(&self) -> bool {
        let name = |s: &str, max| !s.is_empty() && s.len() <= max && !s.chars().any(char::is_control);
        name(&self.user, 32)
            && name(&self.host, 255)
            && !self.host.contains('@')
            && name(&self.database, 64)
            && !matches!(
                self.database.to_ascii_lowercase().as_str(),
                "sys" | "mysql" | "information_schema" | "performance_schema"
            )
            && (self.table.is_empty() || name(&self.table, 64))
            && (self.column.is_empty() || (!self.table.is_empty() && name(&self.column, 64)))
            && (self.routine.is_empty() || name(&self.routine, 64))
            && matches!(self.routine_type.as_str(), "PROCEDURE" | "FUNCTION")
    }
}
