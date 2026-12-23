use super::super::super::{Payload, Reference, Target};

pub(super) fn payload() -> Payload {
    Payload {
        name: "Private draft".into(),
        sql: "SELECT id FROM fixture WHERE id=1".into(),
        target: Target {
            connection: Reference { id: "test-connection".into(), revision: "aa".repeat(32) },
            engine: "postgresql".into(),
            database: "fixture".into(),
            user: "reader".into(),
            host: None,
        },
    }
}
