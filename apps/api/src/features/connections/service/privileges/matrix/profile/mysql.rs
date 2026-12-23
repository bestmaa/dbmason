mod preset;
use super::{Summary, Value};
pub fn describe(r: &Value) -> Summary {
    let a = &r["account"];
    let d = &r["database"];
    let o = &r["objects"];
    if r["status"] != "observed"
        || o["visibleTable"] != true
        || d["wildcard"] != false
        || a["restricted"] != false
    {
        return ("Unknown", "Missing target, incomplete metadata or ambiguous database grant.");
    }
    if o["anyTable"] == true {
        return ("Custom", "A separate table grant falls outside the database preset.");
    }
    if o["anyColumn"] == true || o["anyRoutine"] == true {
        return ("Custom", "A column or routine grant adds access outside the database preset.");
    }
    if a["global"] != "" || a["delegates"] == true || d["grantable"] == true {
        return ("Custom", "Global rights or grant options extend beyond this database preset.");
    }
    if ["roles", "mandatory", "dynamic", "proxy"].iter().any(|k| a[*k] != false) {
        return ("Unknown", "Role activation, proxy or dynamic privileges require review.");
    }
    preset::classify(d["privileges"].as_str())
}
