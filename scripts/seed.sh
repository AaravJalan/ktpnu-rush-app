#!/bin/sh
set -e

DB="http://localhost:9000"
NS="ns=rush-ktp-903f6-default-rtdb"
AUTH="http://localhost:9099/identitytoolkit.googleapis.com/v1/projects/rush-ktp-903f6/accounts:batchCreate"
H="Authorization: Bearer owner"

curl -sf -X PUT -H "$H" -d @rush_config.json "$DB/rush_config.json?$NS" > /dev/null

members=""
users=""
for i in 1 2 3 4 5; do
  email="qa.voter-$i@u.northwestern.edu"
  members="$members\"qa,voter-$i@u,northwestern,edu\":true,"
  users="$users{\"localId\":\"qa-voter-$i\",\"email\":\"$email\",\"emailVerified\":true,\"displayName\":\"QA Voter $i\",\"providerUserInfo\":[{\"providerId\":\"google.com\",\"rawId\":\"qa-voter-$i\",\"email\":\"$email\",\"displayName\":\"QA Voter $i\"}]},"
done

rushees=""
for name in "Ada Lovelace" "Alan Turing" "Grace Hopper" "Linus Torvalds" "Margaret Hamilton" "Dennis Ritchie" "Barbara Liskov" "Ken Thompson"; do
  uid="qa-rushee-$(echo "$name" | tr 'A-Z ' 'a-z-')"
  email="$(echo "$name" | tr 'A-Z ' 'a-z.')@u.northwestern.edu"
  rushees="$rushees\"$uid\":{\"fullName\":\"$name\",\"email\":\"$email\",\"major\":\"Computer Science\",\"grade\":\"First Year\",\"gpa\":\"3.8\",\"hometown\":\"Evanston, IL\",\"gender\":\"Prefer not to say\",\"linkedinURL\":\"\",\"techInterest\":\"QA\",\"whyKTP\":\"QA\",\"scientificBreakthrough\":\"QA\",\"brandCompany\":\"QA\",\"passion\":\"QA\",\"funFact\":\"QA\",\"completed_application\":true,\"stage\":0,\"dropped\":false,\"pending_drop\":false,\"flagged\":false},"
done

curl -sf -X PATCH -H "$H" -d "{${members%,}}" "$DB/ktp_member_emails.json?$NS" > /dev/null
curl -sf -X PATCH -H "$H" -d "{${rushees%,}}" "$DB/rush_users.json?$NS" > /dev/null
curl -sf -X POST -H "$H" -H "Content-Type: application/json" -d "{\"users\":[${users%,}]}" "$AUTH" > /dev/null

echo "Seeded rush_config, qa.voter-{1..5}@u.northwestern.edu and 8 qa-rushee-* applicants"
