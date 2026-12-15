CREATE TABLE IF NOT EXISTS applications (
 id uuid PRIMARY KEY,
 company varchar(120) NOT NULL CHECK (length(trim(company))>0),
 role varchar(120) NOT NULL CHECK (length(trim(role))>0),
 status text NOT NULL CHECK(status IN ('applied','interview','offer','rejected','withdrawn')),
 applied_on date NOT NULL,
 follow_up_on date CHECK(follow_up_on>=applied_on),
 url varchar(2048),
 notes varchar(4000),
 CHECK(status NOT IN ('rejected','withdrawn') OR follow_up_on IS NULL)
);
