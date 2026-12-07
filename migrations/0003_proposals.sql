CREATE TABLE IF NOT EXISTS project_proposals (
 id TEXT PRIMARY KEY,
 project_number INTEGER NOT NULL REFERENCES project_briefs(number),
 title TEXT NOT NULL,
 scope TEXT NOT NULL,
 items TEXT NOT NULL CHECK(json_valid(items)),
 total_minor INTEGER NOT NULL CHECK(total_minor>=0),
 currency TEXT NOT NULL DEFAULT 'GHS',
 terms TEXT NOT NULL,
 timeline TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','sent','accepted','declined')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS proposals_project_idx ON project_proposals(project_number);