use axum::{
    extract::Request,
    http::{StatusCode, header},
    middleware::Next,
    response::Response,
};

pub async fn headers(
    axum::extract::State(origin): axum::extract::State<String>,
    req: Request,
    next: Next,
) -> Response {
    let mut response = if req.headers().get_all(header::ORIGIN).iter().count() > 1
        || req.headers().get(header::HOST).and_then(|v| v.to_str().ok())
            != origin.split_once("://").map(|(_, host)| host)
        || req.headers().get(header::ORIGIN).is_some_and(|v| v != origin.as_str())
        || !matches!(req.method().as_str(), "GET" | "HEAD") && !req.headers().contains_key(header::ORIGIN)
    {
        super::failure::response(StatusCode::FORBIDDEN)
    } else {
        next.run(req).await
    };
    response.headers_mut().insert(header::CACHE_CONTROL, "no-store".parse().unwrap());
    response.headers_mut().insert(
        header::CONTENT_SECURITY_POLICY,
        "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'".parse().unwrap(),
    );
    response
}
