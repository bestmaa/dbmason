#![forbid(unsafe_code)]
mod features;
mod http;
mod runtime;
mod shared;

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let args = std::env::args().skip(1).collect::<Vec<_>>();
    let release = match args.as_slice() {
        [] => false,
        [command] if command == "init" => return shared::identity::initialize(),
        [command] if command == "health" => return runtime::probe(),
        [command] if command == "serve" => true,
        _ => return Err(std::io::Error::other("Expected init, health or serve")),
    };
    let origin = runtime::origin(release)?;
    let address = runtime::bind_address(release)?;
    let state = shared::App::load(features::connections::preflight, release)?;
    let app = http::router(state, origin);
    runtime::serve(address, app).await
}
