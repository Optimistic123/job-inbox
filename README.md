# Job Inbox

Private dashboard that reads **LinkedIn job-alert mail** from Gmail (OAuth scope `gmail.readonly` only), ranks roles against a fullstack React + Golang profile, and helps apply from **your own LinkedIn session**.

Fit means **remote** or **relocation abroad**. Easy Apply is a one-click open of the LinkedIn job URL in a new tab. Optional cover draft. Log applied after you submit.

No Gmail password. No LinkedIn scraping. No stolen sessions. **No unattended Easy Apply** — LinkedIn has no apply API, and automating login or the Easy Apply form would break their terms.

## Local preview

```bash
npm install
npm test
npm run dev
```

Open `http://127.0.0.1:3000`. This VM and local dev have no Google secrets, so the UI shows sample jobs parsed from mock LinkedIn alerts. The viewer is simulated. Applied log uses the local database for that simulated viewer.

## Published app

Set these Cursor app secrets (values never belong in git or chat):

- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `TOKEN_ENCRYPTION_KEY` (long random string used to encrypt stored Gmail tokens)

Confirm publish as **private**. Then in Google Cloud:

1. Enable the Gmail API.
2. Create a Web application OAuth client.
3. Scope: `https://www.googleapis.com/auth/gmail.readonly` only.
4. Redirect URIs:
   - `http://127.0.0.1:3000/api/auth/google/callback`
   - `https://<published-host>/api/auth/google/callback`

Open the app → **Connect Gmail** → **Refresh from Gmail**. Stay signed into LinkedIn in the browser, then **Easy Apply on LinkedIn**.
