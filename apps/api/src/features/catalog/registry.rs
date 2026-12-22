use super::Failure;

pub enum Command {
    PostgresCatalog,
    MysqlCatalog,
}

impl Command {
    pub fn resolve(engine: &str, operation: &str) -> Result<Self, Failure> {
        match (engine, operation) {
            ("postgresql", "catalog") => Ok(Self::PostgresCatalog),
            ("mysql", "catalog") => Ok(Self::MysqlCatalog),
            ("postgresql" | "mysql", _) => Err(Failure::Unsupported),
            _ => Err(Failure::Engine),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{Command, Failure};

    #[test]
    fn reject_before_constructing_a_database_command() {
        for engine in ["mysql", "postgresql"] {
            for action in ["", "admin", "delete", "query", "catalog/../create"] {
                assert!(matches!(Command::resolve(engine, action), Err(Failure::Unsupported)));
            }
        }
        assert!(matches!(Command::resolve("unknown", "catalog"), Err(Failure::Engine)));
    }
}
