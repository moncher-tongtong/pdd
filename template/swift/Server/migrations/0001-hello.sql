CREATE TABLE hello (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  said_at timestamptz NOT NULL
);
