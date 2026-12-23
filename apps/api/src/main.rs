#![forbid(unsafe_code)]
mod features;
mod http;
mod shared;

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let app = http::router(shared::App::load(features::connections::preflight)?);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:39150").await?;
    axum::serve(listener, app).await
}
