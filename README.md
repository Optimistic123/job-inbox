# Job Inbox

Private dashboard that reads **LinkedIn job-alert mail** from Gmail (OAuth scope `gmail.readonly` only), parses the roles, and ranks them against a fullstack React + Golang profile.

No Gmail password. No LinkedIn scraping. **No auto-apply.**

## Local preview

```bash
npm install
npm test
npm run dev
```

Open `http://127.0.0.1:3000`. This VM and local dev have no Google secrets, so the UI shows sample jobs parsed from mock LinkedIn alerts. The viewer is simulated.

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

Open the app → **Connect Gmail** → **Refresh from Gmail**.
