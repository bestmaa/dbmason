mod address;
mod config;
mod health;
mod signal;
pub use address::address as bind_address;
pub use config::origin;
pub use health::probe;
use std::io::Result;
use tokio::time::{Duration, timeout};

pub async fn serve(address: &str, app: axum::Router) -> Result<()> {
    let listener = tokio::net::TcpListener::bind(address).await?;
    let (tx, rx) = tokio::sync::oneshot::channel();
    let mut stop = signal::shutdown()?;
    let mut running = tokio::spawn(async move {
        axum::serve(listener, app)
            .with_graceful_shutdown(async {
                let _ = rx.await;
            })
            .await
    });
    tokio::select! {
        result = &mut running => return result?,
        _ = stop.recv() => { let _=tx.send(()); }
    }
    timeout(Duration::from_secs(15), running).await.map_err(|_| std::io::Error::other("Drain deadline"))??
}
