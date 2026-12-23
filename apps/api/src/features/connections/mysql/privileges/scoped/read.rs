mod guard;
mod target;
use super::{
    BTreeMap, BTreeSet, Connection, Context, Db, Error, Inventory, Mysql, Request, Result, Scope, Step,
    Value, account, database, json, objects, query_scalar,
};
use crate::shared::reader::mysql_configure;
pub async fn inspect(db: &mut Db, ctx: &Context<'_>) -> Result<Inventory> {
    mysql_configure(db).await?;
    let mut tx = db.begin().await?;
    let r = ctx.request;
    let user = guard::user(&mut tx, ctx).await?;
    let target = target::build(r, &r.steps[0]);
    let grants = database::read(&mut tx, &target).await?;
    if grants["wildcard"] != false || grants["grantable"] != false {
        return Err(Error::Forbidden);
    }
    let mut rights = BTreeMap::new();
    rights.insert("Database..".into(), target::rights(&grants["privileges"])?);
    let mut stamps = Vec::new();
    for step in &r.steps {
        stamps.push(guard::object(&mut tx, r, step).await?);
        target::collect(&mut tx, r, step, &mut rights).await?;
    }
    tx.rollback().await?;
    Ok(Inventory { identity: user, stamps, rights })
}
