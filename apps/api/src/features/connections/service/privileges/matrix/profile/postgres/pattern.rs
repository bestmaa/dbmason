pub fn classify(direct: &[(&str, &str)], sequence: bool) -> &'static str {
    let mut expected = vec![("database", "CONNECT")];
    let matches = |set: &[(&str, &str)]| set.len() == direct.len() && set.iter().all(|p| direct.contains(p));
    if matches(&expected) {
        return "Connect";
    }
    expected.extend([("schema", "USAGE"), ("relation", "SELECT")]);
    if sequence {
        expected.push(("sequence", "SELECT"));
    }
    if matches(&expected) {
        return "Read";
    }
    expected.extend(["INSERT", "UPDATE", "DELETE"].map(|p| ("relation", p)));
    if sequence {
        expected.extend([("sequence", "USAGE"), ("sequence", "UPDATE")]);
    }
    if matches(&expected) {
        return "Write";
    }
    expected.push(("schema", "CREATE"));
    expected.extend(["MAINTAIN", "TRIGGER", "TRUNCATE", "REFERENCES"].map(|p| ("relation", p)));
    if matches(&expected) { "Developer" } else { "Custom" }
}
