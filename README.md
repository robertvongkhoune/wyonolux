# Wyonolux website (ready for Netlify)

What's inside
- public/                    the website: index.html, 70 articles, 5 category pages, search, tech calendar, About, Privacy, 404, images
- netlify/functions/subscribe.mjs   newsletter signup (saves emails to Resend)
- netlify.toml               tells Netlify where the site and function are

Deploy (keeps the newsletter signup working)
1. Put this folder in a new GitHub repository (github.com > New repository > upload these files).
2. In Netlify: Add new project > Import an existing project > GitHub > pick the repo.
   Build command: leave empty. Publish directory: public (already set in netlify.toml).
3. Site configuration > Environment variables > add:
   RESEND_API_KEY     your full-access Resend key (mark as secret, scope: Functions)
   RESEND_SEGMENT_ID  e97bfa73-e30c-4b04-9f1c-f0a2e604ebcd
4. Deploys > Trigger deploy.
5. Domain management > Add a domain > your GoDaddy domain, then follow Netlify's DNS steps.

Quick preview only (no newsletter signup): drag the "public" folder onto https://app.netlify.com/drop

Hosting on Hostinger (Node.js app)
- server.mjs serves public/ and runs the newsletter, contact and advertising forms (no npm packages, no build step).
- Entry file: server.mjs. Start command: npm start.
- Environment variables to add in hPanel: RESEND_API_KEY and RESEND_SEGMENT_ID (same values as Netlify).

Internal link rule
- No linking back and forth. If article A links to article B, article B must not link back to A. This covers links in the text, the "Keep reading" line and the "More in ..." cards.
- Run python3 tools/check-links.py before publishing.

Price rule
- Any article that gives prices must say they were checked when it was written, for example "prices checked December 2026" in the heading, or a note at the end.
