use serde_json::Value;
pub enum Reply {
    Data(Value),
    Session(String),
    Clear,
    Codes(Vec<String>),
}
