use super::super::{ExportFormat, Result, csv, json_file};

pub fn header(format: ExportFormat, columns: &[String]) -> Result<String> {
    match format {
        ExportFormat::Csv => Ok(csv::header(columns)),
        ExportFormat::Json => json_file::header(columns),
    }
}

pub fn trailer(format: ExportFormat, truncated: bool) -> &'static str {
    match (format, truncated) {
        (ExportFormat::Csv, _) => "",
        (ExportFormat::Json, true) => "],\"truncated\":true}",
        (ExportFormat::Json, false) => "],\"truncated\":false}",
    }
}
