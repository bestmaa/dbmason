export function seed({ user }, sql, rows) {
  sql(`SET TIME ZONE 'Asia/Kolkata';
    CREATE TABLE activity(team integer, seq integer, exercise varchar(40), started_at timestamptz,
    training_date date, score numeric(16,4), notes text, temporary_flag text, PRIMARY KEY(team,seq));
    INSERT INTO activity VALUES ${rows};
    GRANT SELECT(team,seq,exercise,started_at,training_date,score,temporary_flag) ON activity TO ${user};
    CREATE VIEW activity_view WITH(security_invoker=true,security_barrier=true) AS SELECT team,seq,score FROM activity;
    GRANT SELECT(team,seq,score) ON activity_view TO ${user};`)
  return () => sql(`REVOKE SELECT(temporary_flag) ON activity FROM ${user}`)
}
