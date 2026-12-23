use super::{Connection, Context, Inventory, Result, Tx, process};
pub async fn send(mut tx: Tx<'_>, ctx: &Context<'_>, before: &Inventory) -> Result<usize> {
    let mut sent = ctx.request.steps.len();
    for (count, (s, row)) in ctx.request.steps.iter().zip(&before.rows).enumerate() {
        if s.wanted() != row.direct {
            let mut save = tx.begin().await?;
            if process::one(&mut save, ctx, before, count).await.is_err() {
                save.rollback().await?;
                sent = count;
                break;
            }
            save.commit().await?;
        }
    }
    ctx.check().await?;
    tx.commit().await?;
    Ok(sent)
}
