# Set up the calendars

Each deadline appears by itself in Google Calendar: contractors get their own works, the team gets its projects, and admins get every project. A small script does this every 15 minutes, in the Google account that owns the Firebase project. It is free and needs no key.

## 1. Add the Gmail addresses
Only admins see these.

- A person of the team: **App → People**, *Gmail for the calendar*.
- A contractor: open a project, **By contractor**, the same field under the name.

Tell people that their address is stored and used for this.

## 2. Install the script
Signed in to the Google account that owns the Firebase project:

1. Open https://script.google.com and choose **New project**.
2. **Project Settings** (the gear): tick **Show "appsscript.json" manifest file in editor**.
3. In the editor, replace everything in `appsscript.json` with `calendar/appsscript.json`, and everything in `Code.gs` with `calendar/Code.gs`.
4. Fill in the project ID at the top of `Code.gs` and save.
5. Choose `install` next to **Run** and press **Run**. Google asks for permission and may warn that the app is not verified, because you are its only author. Check that it is this script, then choose **Advanced** to go on.
6. Choose `run` and press **Run** to fill the calendars now.

## 3. What people do
They get an email from Google Calendar. The calendar appears only after they click the link in it and choose **Add**, in the same Google account the email was sent to. They can read it but not change it.

Tried on 2026-12-16 with one Gmail: the script read the database, the shared calendar arrived, the event moved, and the calendar left the list when sharing stopped. Google's daily limit on sharing was not tried.

## Good to know
- A change in the app is in the calendar within about 15 minutes. A restored backup may take until the night.
- Google may limit how many calendars can be shared in a day. The script then waits and goes on by itself.
- If Google emails that the script failed, open the script and look at **Executions**. "Google refused" names the calendar: usually the address is wrong.
- To stop everything, run `removeAll`. It deletes the calendars this script made and nothing else.
