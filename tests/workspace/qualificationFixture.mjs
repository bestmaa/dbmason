import { randomBytes } from 'node:crypto'
import { protect } from '../identity/fixture.mjs'
import { column, field } from './reportFixture.mjs'

export const filters = [
  ['exercise', 'run'],
  ['training_date', '2025-03-02'],
]

export function activityReport(fixture) {
  const pg = fixture.engine === 'postgresql'
  return {
    kind: 'report',
    sources: [
      { schema: pg ? 'public' : fixture.database, table: 'training_events' },
      { schema: pg ? 'report_lookup' : fixture.database + '_reports', table: 'training_points' },
    ],
    joins: [{ kind: 'inner', left: column(0, 'team_id'), right: column(1, 'id') }],
    fields: [field('count', 0, 'id'), field('sum', 1, 'points')],
    filters: filters.map(([name, value]) => ({ field: column(0, name), op: 'eq', value })),
    limit: 100,
  }
}

// Use the reader fixture's disposable database and the second namespace from reportFixture.
export function seedActivity(fixture, sql) {
  const pg = fixture.engine === 'postgresql'
  const login = pg ? fixture.user : `'${fixture.user}'@'%'`
  const marker = randomBytes(20).toString('hex')
  protect(marker)
  const report = activityReport(fixture)
  const [events, points] = report.sources.map(({ schema, table }) => schema + '.' + table)
  const teams = sql.schema + '.training_teams'
  const ids = sql.schema + '.read_items'
  sql.sql(`
    CREATE TABLE ${teams}(id int PRIMARY KEY, team_name varchar(30));
    INSERT INTO ${teams} VALUES(1,'Track'),(2,'Trail');
    CREATE TABLE ${points}(id int PRIMARY KEY, points int);
    INSERT INTO ${points} VALUES(1,3),(2,5);
    CREATE TABLE ${events}(id int PRIMARY KEY, team_id int, exercise varchar(20),
      training_date date, detail text, private_note text, withheld text,
      CONSTRAINT event_team FOREIGN KEY(team_id) REFERENCES ${teams}(id));
    INSERT INTO ${events}
      SELECT n, CASE WHEN MOD(n,2)=0 THEN 1 ELSE 2 END,
        CASE WHEN MOD(n,2)=0 THEN 'run' ELSE 'walk' END,
        CAST(CASE WHEN MOD(n,4)<2 THEN '2025-03-02' ELSE '2025-03-03' END AS date),
        CASE WHEN n=4 THEN REPEAT('z',40000) ELSE 'outdoor' END,
        '${marker}', '${marker}'
      FROM (SELECT (a.id-1)*100+b.id AS n FROM ${ids} a CROSS JOIN ${ids} b
        WHERE a.id<=50 AND b.id<=100) numbered;
    GRANT SELECT(id,team_name) ON ${teams} TO ${login};
    GRANT SELECT(id,points) ON ${points} TO ${login};
    GRANT SELECT(id,team_id,exercise,training_date,detail,private_note) ON ${events} TO ${login};`)
  if (pg) {
    sql.sql(`INSERT INTO ${events} VALUES(0,1,'run','2025-03-02','${marker}',NULL,NULL);
      ALTER TABLE ${events} ENABLE ROW LEVEL SECURITY;
      CREATE POLICY visible_training ON ${events} USING (id > 0);`)
  }
  return {
    report,
    revoke: () => sql.sql(`REVOKE SELECT(points) ON ${points} FROM ${login}`),
    restore: () => sql.sql(`GRANT SELECT(points) ON ${points} TO ${login}`),
    count: () => sql.sql(`SELECT count(*) FROM ${events}`),
  }
}
