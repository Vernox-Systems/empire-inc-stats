# Empire.Inc live faction perks image

This project reads Empire.Inc's current faction upgrades from Torn API v2, renders a branded PNG, and deploys it to GitHub Pages every 15 minutes.

The public repository contains only code and artwork. The Torn key is read from the encrypted GitHub Actions secret named `APIKey` and is sent to Torn in the `Authorization: ApiKey ...` request header. It is never written to the generated site.

## One-time GitHub setup

1. Create a dedicated Torn **Minimal Access** key whose faction position has **Faction API Access** permission.
2. In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Name it `APIKey` and paste the dedicated key as its value.
4. Open **Settings → Pages** and set **Source** to **GitHub Actions**.
5. Open **Actions → Update faction perks image → Run workflow** for the first deployment.

The scheduled workflow then runs every 15 minutes. GitHub schedules can occasionally start a few minutes late.

Manual workflow runs include a `force_mode` choice for verification. Leave it on
`auto` for production. Selecting `war` or `peace` affects only that one manual
deployment; the next scheduled run returns to the state reported by Torn.

## URLs

For a project repository named `REPOSITORY` owned by `OWNER`:

- Preview: `https://OWNER.github.io/REPOSITORY/`
- Direct PNG: `https://OWNER.github.io/REPOSITORY/faction-perks.png`

Use the direct PNG URL in the Torn faction description.

## Local development

```bash
npm install
npm test
npm run render:sample
npm run render:war -- --output site/faction-perks-war.png
```

To render live data locally without putting the key in a file:

```bash
read -rsp "Torn API key: " TORN_API_KEY && export TORN_API_KEY
npm run render
unset TORN_API_KEY
```

`config/perk-overrides.json` converts Torn's upgrade names into recruiting-friendly labels and categories. Add an entry there if a live upgrade needs different wording.

The peacetime renderer includes every active upgrade returned in the `peace`
branches and expands from two to four columns as needed. Core administrative
capacity and wartime branch details are intentionally excluded from the public
recruiting graphic. When Torn reports `state: "war"`, the renderer replaces all
upgrade values with the confidential war-mode panel.
