use super::super::{Error, Result, Value, json};

pub fn message(result: Result<Value>, warning: bool, export: bool) -> Value {
    match result {
        Ok(mut data) if export => {
            data["kind"] = json!("complete");
            data
        }
        Ok(data) if warning => {
            json!({"kind":"complete", "truncated":data["truncated"], "historyWarning":true})
        }
        Ok(data) => json!({"kind":"complete", "truncated":data["truncated"]}),
        Err(Error::Cancelled) => json!({"kind":"error", "code":"cancelled"}),
        Err(error) => json!({"kind":"error", "code":code(error)}),
    }
}

fn code(error: Error) -> &'static str {
    match error {
        Error::Invalid => "400",
        Error::Denied | Error::Attempt => "401",
        Error::Forbidden => "403",
        Error::Conflict | Error::Cancelled => "409",
        Error::Busy => "429",
        Error::Store | Error::Incomplete(_) => "503",
        Error::Remote => "502",
        Error::Timeout => "504",
    }
}
