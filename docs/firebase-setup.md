# Set up Firebase

Everything here is on the free Spark plan. No card is needed. Button names in the Firebase console may differ slightly.

## 1. Create the project
1. Open https://console.firebase.google.com and sign in with the Google account that will own the project.
2. Choose **Create a project** and name it, for example `northcoast-plan-test`. Turn Google Analytics off.

## 2. Create the database
1. In the menu, open **Databases & Storage → Firestore** and choose **Create database**.
2. Keep the Standard edition and the name `(default)`.
3. Location: pick one in Europe, such as `europe-west1`. It cannot be changed later.
4. Choose **production mode**. Nobody can read anything until step 5.

## 3. Turn on sign-in
1. Open **Security → Authentication**, choose **Get started**, then **Email/Password**. Enable only the first switch.
2. Open **Settings → Authorized domains** and add `omarayman85.github.io`.

## 4. Get the web app settings
1. Open **Project settings** (the gear). Under **Your apps**, choose the web icon `</>`.
2. Name it `Northcoast Plan`. Leave Firebase Hosting off.
3. Copy `apiKey`, `authDomain`, `projectId` and `appId` into a file named `.env` in this folder:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
```

These four values are not secret. Every web app shows them to the browser. The permission rules protect the data.

Commit `.env`. The page is built on GitHub, which needs it.

## 5. Send the permission rules
In a terminal in this folder, with your project ID in place of `PROJECT_ID`:

```
npx firebase login
npx firebase deploy --only firestore --project PROJECT_ID
```

## 6. Add the first admin
In **Firestore → Data**, choose **Start collection**:

- Collection ID: `members`
- Document ID: the admin's email, all in lowercase
- Fields:
  - `name` (string): the name to show
  - `role` (string): `admin`
  - `active` (boolean): `true`

## 7. Publish
In the GitHub repo:

1. **Settings → Pages → Source**: GitHub Actions.
2. **Settings → Environments → github-pages**: allow the branch `react-app`.
3. Push `react-app`. The **Actions** tab shows the progress.

## 8. Sign in and load the data
1. Open the app and choose **First time? Create your password**. Use the same email.
2. Open the link in the confirmation email (check spam), go back to the app and choose **I've confirmed**.
3. Open **⋯ → Restore backup** and choose `import-data/start.backup.json`. Almond should show 20% and Sea Front 0%.
4. Add everyone else in **⋯ → People**.
