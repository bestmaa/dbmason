export function seedTree(sql, login) {
  sql(`CREATE DATABASE treepeer;
  CREATE DATABASE tree_denied;
  USE treepeer;
  CREATE TABLE read_items(id int);
  INSERT INTO read_items VALUES(731);
  CREATE TABLE \`quoted \`\`name\`\`%._\`(id int);
  INSERT INTO \`quoted \`\`name\`\`%._\` VALUES(13);
  CREATE TABLE temporary_name(id int);
  CREATE VIEW named_view AS SELECT 1 AS id;
  ${Array.from({ length: 205 }, (_, i) => 'CREATE TABLE sample_' + i + '(id int);').join('\n')}
  GRANT SELECT(id) ON treepeer.read_items TO ${login};
  GRANT SELECT(id) ON treepeer.\`quoted \`\`name\`\`%._\` TO ${login};
  GRANT SELECT ON treepeer.* TO ${login};
  CREATE DATABASE tree_limited;
  CREATE TABLE tree_limited.item(id int);
  GRANT SELECT ON tree_limited.item TO ${login};`)
  return {
    schema: 'treepeer',
    quoted: 'quoted \`name\`%._',
    change: () => sql('RENAME TABLE treepeer.temporary_name TO treepeer.new_name;'),
    revoke: () => sql(`REVOKE SELECT ON tree_limited.item FROM ${login}`),
  }
}
