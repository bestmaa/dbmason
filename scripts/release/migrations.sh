#!/usr/bin/env bash
set -euo pipefail
umask 077
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
export DATABASE_URL="file:$work/status.sqlite" CI=1
pnpm payload migrate
pnpm payload migrate:status > "$work/status"
node --input-type=module - "$work/status" "$work/status.sqlite" <<'JS'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
const status=readFileSync(process.argv[2],'utf8').replace(/\x1b\[[0-9;]*m/g,'')
const db=new DatabaseSync(process.argv[3],{readOnly:true})
const rows=db.prepare('SELECT name FROM payload_migrations ORDER BY id').all()
assert.equal(rows.length,4)
assert.equal(new Set(rows.map(r=>r.name)).size,4)
for(const {name} of rows) assert.ok(status.split('\n').some(line=>line.includes(name)&&line.includes('Yes')))
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
db.close()
console.log('Clean legacy store migrated and status verified.')
JS
