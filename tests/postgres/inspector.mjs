export function seed({ user }, sql) {
  const target = `"Route ""Data"""."city list"`
  const login = user
  const run = sql
  run(`CREATE SCHEMA "Route ""Data""";
  GRANT USAGE ON SCHEMA "Route ""Data""" TO ${login};
  CREATE TABLE "city list" (zone int, "city no" int, PRIMARY KEY(zone,"city no"));
  INSERT INTO "city list" VALUES(1,7);
  GRANT SELECT(zone,"city no") ON "city list" TO ${login};
  CREATE TABLE ${target} (zone int,"city no" int,city varchar(36),internal_code int,
    PRIMARY KEY(zone,"city no"), UNIQUE(city,zone));
  INSERT INTO ${target} VALUES(1,7,'North',0),(2,7,'South',1),(1,8,'West',2);
  GRANT SELECT(zone,"city no",city) ON ${target} TO ${login};
  CREATE TABLE "route map" (route int PRIMARY KEY,area int,"from no" int,to_no int,
    memo varchar(55) DEFAULT 'never_return_literal',private_no int,
    CONSTRAINT depart FOREIGN KEY(area,"from no") REFERENCES ${target}(zone,"city no"),
    CONSTRAINT arrive FOREIGN KEY(area,to_no) REFERENCES ${target}(zone,"city no"),
    CONSTRAINT withheld FOREIGN KEY(area,private_no) REFERENCES ${target}(zone,"city no"));
  INSERT INTO "route map"(route,area,"from no",to_no) VALUES(1,1,7,8),(2,1,7,NULL),(3,1,NULL,8);
  CREATE INDEX route_parts ON "route map"(area,to_no) INCLUDE (memo);
  CREATE INDEX limited_index ON "route map"(lower(memo));
  GRANT SELECT(route,area,"from no",to_no,memo) ON "route map" TO ${login};`)
  run(`INSERT INTO visible_parent SELECT id FROM read_items WHERE id<=52;
       INSERT INTO read_links(id) SELECT id FROM visible_parent WHERE id<=51;`)
  return {
    revoke: () => run(`REVOKE SELECT("city no") ON ${target} FROM ${login}`),
    restore: () => run(`GRANT SELECT("city no") ON ${target} TO ${login}`),
  }
}
