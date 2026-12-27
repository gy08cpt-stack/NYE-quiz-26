# Rivals NYE Quiz – phone join test (Vercel)

Players scan a QR code, enter a name, take a selfie, then answer 4 questions on their phone.
Right/wrong is NOT shown until the host finishes question 4.

## Files
- public/index.html  – player page (join + answer + results)
- public/host.html   – host page (QR code, players, Next / Finish, results)
- api/[action].js    – all server logic (join, answer, state, host)
- api/_questions.js  – the 4 test questions (edit these; answers never leave the server until the end)
- local-server.js    – run locally: `node local-server.js` then open http://localhost:3000/host.html

## Deploy to Vercel (personal account)
1. Put this folder in a GitHub repo (or run `npx vercel` in this folder).
2. In Vercel: import the project. No build settings needed.
3. Project > Storage / Marketplace > add **Upstash Redis** and connect it to the project (adds the env vars automatically).
4. Project > Settings > Environment Variables: add `HOST_PIN` (your own PIN; default is 1234).
5. Redeploy. Open `https://<your-project>.vercel.app/host` on your laptop, enter the PIN, show the QR code.

## Notes
- Without Upstash the app falls back to memory – OK locally, NOT reliable on Vercel.
- Use "Reset everything" on the host page between test runs and after the party.
- Selfies are stored (small JPEGs) in the database – delete them after the night.
