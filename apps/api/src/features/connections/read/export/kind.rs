mod projection;
mod report;
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum ExportKind {
    String,
    Number,
    Boolean,
    Json,
}

impl ExportKind {
    pub fn from_type(name: &str) -> Self {
        match name {
            "int2" | "int4" | "int8" | "tinyint" | "smallint" | "mediumint" | "int" | "bigint"
            | "numeric" | "decimal" | "float4" | "float8" | "float" | "double" | "real" => Self::Number,
            "bool" | "boolean" => Self::Boolean,
            "json" | "jsonb" => Self::Json,
            _ => Self::String,
        }
    }
}
