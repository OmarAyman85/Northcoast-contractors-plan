/**
 * A small test before the calendar feature is built. It only reads the list of projects,
 * and only touches one calendar it makes itself, "SCAS – test".
 *
 * Run by the Google account that owns the Firebase project:
 *  1. Open script.google.com and choose New project.
 *  2. Project Settings (the gear): tick "Show appsscript.json manifest file in editor".
 *  3. Editor: replace everything in appsscript.json with the file of that name, and everything in Code.gs with this file.
 *  4. Fill in the two lines below and save.
 *  5. Choose a function next to Run and press Run, one at a time, in this order:
 *     readDatabase, shareCalendar, moveEvent, stopSharing, cleanUp.
 * The first time, Google asks for permission and may warn that the app is not verified. That is because
 * you are its only author: check that it is this script, then choose Advanced to go on.
 */
const FIREBASE_PROJECT = '' // the project ID, from Firebase → Project settings
const TEST_GMAIL = '' // who receives the test calendar

const saved = () => PropertiesService.getScriptProperties()
const inDays = (n) => Utilities.formatDate(new Date(Date.now() + n * 864e5), Session.getScriptTimeZone(), 'yyyy-MM-dd')
const day = (n) => ({ start: { date: inDays(n) }, end: { date: inDays(n + 1) } })

function testCalendar() {
  const id = saved().getProperty('testCalendar')
  if (!id) throw new Error('Run shareCalendar first')
  return id
}

function readDatabase() {
  if (!FIREBASE_PROJECT) throw new Error('Fill in FIREBASE_PROJECT first')
  const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents/projects?pageSize=100&mask.fieldPaths=name`
  const answer = UrlFetchApp.fetch(encodeURI(url), {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': FIREBASE_PROJECT },
    muteHttpExceptions: true,
  })
  if (answer.getResponseCode() !== 200) throw new Error(`Database: ${answer.getResponseCode()} ${answer.getContentText()}`)
  console.log(`Database: OK, ${(JSON.parse(answer.getContentText()).documents || []).length} projects`)
}

function shareCalendar() {
  if (!TEST_GMAIL) throw new Error('Fill in TEST_GMAIL first')
  if (saved().getProperty('testCalendar')) throw new Error('The test calendar is already there. Run cleanUp to start again')
  const { id } = Calendar.Calendars.insert({ summary: 'SCAS – test', timeZone: Session.getScriptTimeZone() })
  saved().setProperty('testCalendar', id)
  const event = Calendar.Events.insert({ summary: 'Painting · Villa 1 · Test project', ...day(3) }, id)
  saved().setProperty('testEvent', event.id)
  Calendar.Acl.insert({ role: 'reader', scope: { type: 'user', value: TEST_GMAIL } }, id, { sendNotifications: true })
  console.log('Shared. Check the test Gmail: is there an email, and what must be tapped for the calendar to appear?')
}

function moveEvent() {
  Calendar.Events.patch(day(5), testCalendar(), saved().getProperty('testEvent'))
  console.log(`Moved to ${inDays(5)}. How long until it moves in the test Gmail’s calendar?`)
}

function stopSharing() {
  Calendar.Acl.remove(testCalendar(), 'user:' + TEST_GMAIL)
  console.log('Sharing stopped. Does the calendar leave the test Gmail’s list?')
}

function cleanUp() {
  Calendar.Calendars.remove(testCalendar())
  saved().deleteProperty('testCalendar')
  saved().deleteProperty('testEvent')
  console.log('The test calendar is deleted.')
}
