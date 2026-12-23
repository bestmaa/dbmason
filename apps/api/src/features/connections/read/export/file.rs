mod buffer;
mod cell;
mod csv;
mod json_file;
mod write;
use super::{Error, Export, ExportFormat, Output, Result};

pub struct ExportFile {
    pub text: String,
    pub rows: usize,
    pub bytes: usize,
    pub truncated: bool,
}
