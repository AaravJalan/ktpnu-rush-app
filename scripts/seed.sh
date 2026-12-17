#!/bin/sh
set -e

DB="http://localhost:9000"
NS="ns=rush-ktp-903f6-default-rtdb"
AUTH="http://localhost:9099/identitytoolkit.googleapis.com/v1/projects/rush-ktp-903f6/accounts:batchCreate"
H="Authorization: Bearer owner"

curl -sf -X PUT -H "$H" -d @rush_config.json "$DB/rush_config.json?$NS" > /dev/null

account() {
  users="$users{\"localId\":\"$1\",\"email\":\"$2\",\"emailVerified\":true,\"displayName\":\"$3\",\"providerUserInfo\":[{\"providerId\":\"google.com\",\"rawId\":\"$1\",\"email\":\"$2\",\"displayName\":\"$3\"}]},"
}

members=""
member_names=""
users=""
account qa-admin qa.admin@u.northwestern.edu "QA Admin"
member_names="\"qa,admin@u,northwestern,edu\":\"QA Admin\","
for i in 1 2 3 4 5; do
  email="qa.voter-$i@u.northwestern.edu"
  members="$members\"qa,voter-$i@u,northwestern,edu\":true,"
  member_names="$member_names\"qa,voter-$i@u,northwestern,edu\":\"QA Voter $i\","
  account "qa-voter-$i" "$email" "QA Voter $i"
done

rushees="\"qa-admin\":{\"fullName\":\"QA Admin\",\"email\":\"qa.admin@u.northwestern.edu\",\"admin\":true},"
for name in "Ada Lovelace" "Alan Turing" "Grace Hopper" "Linus Torvalds" "Margaret Hamilton" "Dennis Ritchie" "Barbara Liskov" "Ken Thompson"; do
  uid="qa-rushee-$(echo "$name" | tr 'A-Z ' 'a-z-')"
  email="$(echo "$name" | tr 'A-Z ' 'a-z.')@u.northwestern.edu"
  account "$uid" "$email" "$name"
  rushees="$rushees\"$uid\":{\"fullName\":\"$name\",\"email\":\"$email\",\"major\":\"Computer Science\",\"grade\":\"Freshman\",\"gpa\":\"3.8\",\"hometown\":\"Evanston, IL\",\"gender\":\"Prefer not to say\",\"linkedinURL\":\"\",\"techInterest\":\"QA\",\"whyKTP\":\"QA\",\"scientificBreakthrough\":\"QA\",\"brandCompany\":\"QA\",\"passion\":\"QA\",\"funFact\":\"QA\",\"completed_application\":true,\"stage\":0,\"dropped\":false,\"pending_drop\":false,\"flagged\":false},"
done

curl -sf -X PATCH -H "$H" -d '{"qa,admin@u,northwestern,edu":true}' "$DB/admin_emails.json?$NS" > /dev/null
curl -sf -X PATCH -H "$H" -d "{${members%,}}" "$DB/ktp_member_emails.json?$NS" > /dev/null
curl -sf -X PATCH -H "$H" -d "{${member_names%,}}" "$DB/ktp_member_names.json?$NS" > /dev/null
curl -sf -X PATCH -H "$H" -d "{${rushees%,}}" "$DB/rush_users.json?$NS" > /dev/null
curl -sf -X POST -H "$H" -H "Content-Type: application/json" -d "{\"users\":[${users%,}]}" "$AUTH" > /dev/null

echo "Seeded rush_config, qa.admin@u.northwestern.edu, qa.voter-{1..5}@u.northwestern.edu and 8 qa-rushee-* applicants (signable as <first>.<last>@u.northwestern.edu)"
