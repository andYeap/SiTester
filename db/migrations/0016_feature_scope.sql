-- Fitur universal vs. fitur khusus proyek.
-- Fitur lama tanpa proyek menjadi universal; fitur lama berproyek menjadi
-- terbatas pada proyek tersebut (bisa ditambah proyek lain lewat UI).

ALTER TABLE features ADD COLUMN IF NOT EXISTS is_universal boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS feature_projects (
  feature_id bigint NOT NULL REFERENCES features(id) ON DELETE CASCADE,
  project_id bigint NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  PRIMARY KEY (feature_id, project_id)
);
CREATE INDEX IF NOT EXISTS feature_projects_project_idx ON feature_projects (project_id);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'features' AND column_name = 'project_name'
  ) THEN
    INSERT INTO feature_projects (feature_id, project_id)
    SELECT f.id, p.id
      FROM features f
      JOIN projects p ON p.name = f.project_name
     WHERE f.project_name IS NOT NULL AND btrim(f.project_name) <> ''
    ON CONFLICT DO NOTHING;

    UPDATE features
       SET is_universal = false
     WHERE project_name IS NOT NULL AND btrim(project_name) <> '';

    ALTER TABLE features DROP CONSTRAINT IF EXISTS features_project_name_fk;
    ALTER TABLE features DROP COLUMN project_name;
  END IF;
END $$;
