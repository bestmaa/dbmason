use tokio::signal::unix::{Signal, SignalKind, signal};
pub fn shutdown() -> std::io::Result<Signal> {
    signal(SignalKind::terminate())
}
