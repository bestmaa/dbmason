#[derive(Clone, Copy, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Text,
    Number,
    Date,
    Instant,
    Other,
}
impl Kind {
    pub fn from_type(name: &str) -> Self {
        match name {
            "bpchar" | "char" | "varchar" | "tinytext" | "text" | "mediumtext" | "longtext" => Self::Text,
            "int2" | "int4" | "int8" | "tinyint" | "smallint" | "mediumint" | "int" | "bigint"
            | "numeric" | "decimal" => Self::Number,
            "date" => Self::Date,
            "datetime" | "timestamp" | "timestamptz" => Self::Instant,
            _ => Self::Other,
        }
    }
}
