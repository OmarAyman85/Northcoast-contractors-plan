# SCAS Residential

Contractors and progress tracker. React, Bootstrap and Firebase.

- `npm run dev` starts the app
- `npm run dev:local` starts it with a local test database and the test people in `scripts/dev-people.json`
- `npm test` runs the app tests
- `npm run test:rules` runs the database permission tests (needs Java 21)

To connect a Firebase project, follow [docs/firebase-setup.md](docs/firebase-setup.md). Pushing to `react-app` runs the tests and publishes the page.

To put deadlines in Google Calendar, follow [docs/calendar-setup.md](docs/calendar-setup.md).
