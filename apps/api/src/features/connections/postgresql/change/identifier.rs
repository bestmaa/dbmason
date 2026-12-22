pub fn ident(name: &str) -> String {
    format!("\"{}\"", name.replace('"', "\"\""))
}
