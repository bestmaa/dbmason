use super::{Error, Plan, Result, object_name};

#[derive(serde::Deserialize, serde::Serialize)]
#[serde(deny_unknown_fields)]
pub struct ReportSource {
    pub schema: String,
    pub table: String,
}

impl ReportSource {
    pub fn validate(&self, pg: bool) -> Result<()> {
        if !object_name(&self.schema, pg) || !object_name(&self.table, pg) {
            return Err(Error::Invalid);
        }
        let schema = self.schema.to_ascii_lowercase();
        if (pg && (schema.starts_with("pg_") || schema == "information_schema"))
            || (!pg
                && matches!(schema.as_str(), "mysql" | "sys" | "information_schema" | "performance_schema"))
        {
            return Err(Error::Forbidden);
        }
        Ok(())
    }

    pub fn plan(&self) -> Plan {
        Plan::new(self.schema.clone(), self.table.clone())
    }
}
