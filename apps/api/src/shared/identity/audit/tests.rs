use super::{Connection, Event, Reason};
#[test]
fn preserve_intent_and_distinguish_partial_and_uncertain_results() {
    let db = Connection::open_in_memory().unwrap();
    let schema = std::fs::read_to_string("control/v1.sql").unwrap();
    db.execute_batch(&schema).unwrap();
    for (reason, name) in [(Reason::Partial, "partial"), (Reason::Uncertain, "uncertain")] {
        let Ok(mut event) = Event::new("lifecycle.Disable", "private name", "mysql") else { panic!() };
        event.link("private proof");
        assert!(event.append(&db, Reason::Requested).is_ok());
        assert!(event.append(&db, reason).is_ok());
        let sql = "SELECT outcome,target,message FROM audit_events WHERE request_id=? ORDER BY id";
        let mut stmt = db.prepare(sql).unwrap();
        let mut rows = stmt.query([event.id]).unwrap();
        for (outcome, code) in [("requested", "requested"), ("failed", name)] {
            let row = rows.next().unwrap().unwrap();
            assert_eq!(row.get::<_, String>(0).unwrap(), outcome);
            let msg = row.get::<_, String>(2).unwrap();
            assert!(!msg.contains("private"));
            assert!(!row.get::<_, String>(1).unwrap().contains("private"));
            assert_eq!(serde_json::from_str::<serde_json::Value>(&msg).unwrap()["reason"], code);
        }
        assert!(rows.next().unwrap().is_none());
    }
}
