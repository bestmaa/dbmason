#[derive(Default, serde::Serialize)]
pub(super) struct Page {
    pub more: bool,
    pub clipped: Vec<usize>,
    pub key: Option<String>,
    pub choices: Vec<String>,
}
