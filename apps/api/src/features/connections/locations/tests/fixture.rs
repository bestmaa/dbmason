use super::super::{Connection, Location, Reference};

pub fn store() -> Connection {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch("PRAGMA foreign_keys=ON").unwrap();
    db.execute_batch(include_str!("../../../../../control/v1.sql")).unwrap();
    db.execute_batch(include_str!("../../../../../control/v2.sql")).unwrap();
    db.execute_batch(include_str!("../../../../../control/v3.sql")).unwrap();
    db.execute_batch("INSERT INTO users(id,name,email,password_format,hash,created_at,updated_at) VALUES
        (1,'One','one@fixture.test','argon2id','hash','2026-01-01','2026-01-01'),
        (2,'Two','two@fixture.test','argon2id','hash','2026-01-01','2026-01-01');
        INSERT INTO connections(id,public_id,name,engine,host,port,maintenance_database,username,ssl_mode,created_by_id,created_at,updated_at)
        VALUES(1,'fixture-connection','Fixture','postgresql','localhost',5432,'fixture','manager','disable',1,'2026-01-01','2026-01-01');").unwrap();
    db
}

pub fn location(index: usize) -> Location {
    Location {
        connection: Reference { id: "fixture-connection".into(), revision: "ab".repeat(32) },
        database: format!("db_{index:02}"),
    }
}
