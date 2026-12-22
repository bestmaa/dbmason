use super::{Record, Result, Value, json};
impl Record {
    pub fn view(&self, manage: bool) -> Result<Value> {
        let profile = &self.profile;
        let revision = self.revision()?;
        let mut data = json!({"id":self.id,"revision":revision,"name":profile.name,"engine":profile.engine});
        if manage {
            data["target"] = json!(profile.target);
            data["external"] = json!(profile.external);
        }
        Ok(data)
    }
}
