mod cell;
mod request;
mod search;
#[derive(Clone, Copy)]
pub enum Window {
    Legacy,
    Page { describe: bool },
    Cell { start: usize },
}
impl Window {
    pub fn paged(self) -> bool {
        matches!(self, Self::Page { .. })
    }
    pub fn cell(self) -> bool {
        matches!(self, Self::Cell { .. })
    }
    pub fn start(self) -> usize {
        if let Self::Cell { start } = self { start } else { 0 }
    }
    pub fn cap(self) -> usize {
        if self.paged() { 1024 } else { 32768 }
    }
    pub fn describe(self) -> bool {
        matches!(self, Self::Page { describe: true })
    }
}
