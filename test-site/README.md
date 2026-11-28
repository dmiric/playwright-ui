# Northwind Studio test site

A three-page static site used as a local target for Playwright traces and UI
checks. It is deliberately plain: HTML, one shared CSS file, no build step, no
JavaScript and no external assets.

## Pages

| Page | File | What it covers |
|---|---|---|
| Home | `index.html` | Hero, service cards, stats, call to action |
| About us | `about.html` | Story, values, team profiles |
| Contact | `contact.html` | Contact details, project brief form, next steps |

The studio, people, address and contact details are fictional.

![Home page, desktop](screenshots/home.png)

## Run

```bash
./serve.sh          # http://127.0.0.1:8123
./serve.sh 8124     # another port
```

Then open <http://127.0.0.1:8123/>. Opening `index.html` directly also works,
but a server is closer to how Playwright will see it.

## User journey tests

The journeys live in [`m0/tests/site.journey.spec.ts`](../m0/tests/site.journey.spec.ts)
and run through the scratch Playwright runner. The runner's config starts this
site on port 8123 automatically.

```bash
cd m0
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers \
  ./node_modules/.bin/playwright test tests/site.journey.spec.ts --workers=1
```

The suite covers four journeys: a first-time visitor who reads the services,
meets the team and starts a brief; a returning visitor who reaches the contact
details through the footer; a phone-sized visitor who navigates home to contact;
and a visitor who is stopped from sending an incomplete brief.

## Notes

- The contact form uses `mailto:` because there is no backend. It opens the
  visitor's mail client; the fields and validation are still testable.
- Navigation is repeated in the header and footer, and the current page is
  marked with `aria-current="page"`.
- Layout is responsive at 860px and 540px, with a reduced-motion fallback.
