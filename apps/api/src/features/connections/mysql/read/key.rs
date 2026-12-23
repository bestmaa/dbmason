mod ordered;
use super::{Db, Plan, Result, query_scalar};
pub use ordered::{normalize, ordered as primary};
// Index metadata includes composite key parts omitted by column-level visibility.
const PRIMARY: &str = "SELECT c.COLUMN_NAME FROM information_schema.columns c
 JOIN information_schema.statistics i ON BINARY i.TABLE_SCHEMA=BINARY c.TABLE_SCHEMA
 AND BINARY i.TABLE_NAME=BINARY c.TABLE_NAME AND BINARY i.COLUMN_NAME=BINARY c.COLUMN_NAME
 WHERE BINARY c.TABLE_SCHEMA=BINARY DATABASE() AND BINARY c.TABLE_NAME=BINARY ?
 AND i.INDEX_NAME='PRIMARY' AND i.SEQ_IN_INDEX=1 AND i.SUB_PART IS NULL
 AND c.DATA_TYPE IN ('tinyint','smallint','mediumint','int','bigint') AND c.COLUMN_TYPE NOT LIKE '%unsigned%'
 AND NOT EXISTS(SELECT 1 FROM information_schema.statistics s
 WHERE BINARY s.TABLE_SCHEMA=BINARY i.TABLE_SCHEMA AND BINARY s.TABLE_NAME=BINARY i.TABLE_NAME
 AND s.INDEX_NAME='PRIMARY' AND s.SEQ_IN_INDEX>1)";
pub async fn single(db: &mut Db, p: &Plan) -> Result<Option<String>> {
    if !p.window.paged() && !p.window.cell() {
        return Ok(None);
    }
    Ok(query_scalar(PRIMARY).bind(&p.table).fetch_optional(db).await?)
}
