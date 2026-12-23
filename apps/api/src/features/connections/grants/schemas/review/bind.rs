use super::super::Ticket;
use super::{Context, Result, confirmations, json};
impl Context<'_> {
    pub async fn review(&self, ticket: Option<Ticket>, state: &str) -> Result<Option<String>> {
        self.check().await?;
        let r = self.request;
        let fields = json!([
            "postgres-schema",
            self.token,
            self.session.actor,
            self.ip,
            r.connection.id,
            r.connection.revision,
            r.database,
            r.create,
            state
        ]);
        let digest = openssl::sha::sha256(fields.to_string().as_bytes());
        if let Some(ticket) = ticket {
            confirmations::verify(ticket, digest)?;
            Ok(None)
        } else {
            confirmations::review(digest, None)
        }
    }
}
