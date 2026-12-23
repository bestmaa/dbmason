use axum::extract::Request;

pub(super) struct Policy {
    pub workspace: bool,
    pub allow_body: bool,
    pub limit: usize,
}

pub(super) fn classify(req: &Request) -> Policy {
    let path = req.uri().path();
    let post = req.method() == "POST";
    let workspace = path.starts_with("/api/v1/workspace/");
    let library = path == "/api/v1/query-library" && post;
    let locations = path == "/api/v1/locations" && post;
    let read =
        workspace && ["/read", "/stream", "/cancel"].iter().any(|suffix| path.ends_with(suffix)) && post;
    let login = path == "/api/v1/session" && post;
    let identity = (matches!(path, "/api/v1/identity" | "/api/v1/connections") && post) || locations;
    let limit = match (identity, login, workspace || library) {
        (true, _, _) => 8192,
        (_, true, _) => 1024,
        (_, _, true) if path.ends_with("/cancel") => 1024,
        (_, _, true) => 262_144,
        _ => 65_536,
    };
    let json_errors = workspace || library || locations;
    Policy { workspace: json_errors, allow_body: read || login || identity || library, limit }
}
