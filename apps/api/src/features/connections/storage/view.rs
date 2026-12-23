mod environment;
use super::{Record, Result, Value, json};
impl Record {
    pub fn view(&self, manage: bool, read: bool) -> Result<Value> {
        let profile = &self.profile;
        let revision = self.revision()?;
        let mut data = json!({"id":self.id,"revision":revision,"name":profile.name,"engine":profile.engine});
        data["environment"] = json!(environment::name(&revision));
        data["capabilities"] = json!({"manage":manage,"read":read,"activity":true});
        if manage {
            data["target"] = json!(profile.target);
            data["external"] = json!(profile.external);
        }
        Ok(data)
    }
}
