mod validate;
use super::{Export, ExportFile, ExportFormat, Output, Result, buffer, csv, json_file};

impl Export {
    pub fn file(&self, output: &Output) -> Result<ExportFile> {
        validate::check(self, output)?;
        let rows = output.export_rows();
        let count = self.max_rows.min(rows.len());
        let truncated = output.export_truncated() || rows.len() > count;
        let mut file = buffer::Buffer::new(self.format, output.names(), self.max_bytes)?;
        for (index, row) in rows.iter().take(count).enumerate() {
            let encoded = match self.format {
                ExportFormat::Csv => csv::row(row, output.export_kinds())?,
                ExportFormat::Json => json_file::row(row, output.export_kinds())?,
            };
            if !file.push(&encoded, truncated || index + 1 < count) {
                break;
            }
        }
        let truncated = truncated || file.rows() < count;
        file.finish(truncated)
    }
}
