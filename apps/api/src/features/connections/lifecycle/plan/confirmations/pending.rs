use super::{Duration, Error, Instant, PLANS, Result};
type Ticket = (Instant, [u8; 32]);
pub fn take(proof: &str) -> Result<Ticket> {
    let ticket = PLANS.lock().map_err(|_| Error::Store)?.remove(proof).ok_or(Error::Conflict)?;
    valid(ticket.0)?;
    Ok(ticket)
}
fn valid(start: Instant) -> Result<()> {
    if start.elapsed() >= Duration::from_secs(120) {
        return Err(Error::Conflict);
    }
    Ok(())
}
pub fn verify((start, expected): Ticket, digest: [u8; 32]) -> Result<()> {
    valid(start)?;
    if expected != digest {
        return Err(Error::Conflict);
    }
    Ok(())
}
