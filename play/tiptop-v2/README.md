# TipTop V2 Experiences

This portfolio addition combines a **synthetic browser sandbox** with a separate **verified local quickstart** for the independent TipTop V2 Flask application.

## Browser preview

From the portfolio root:

```sh
python3 -m http.server 5058
```

Open the local preview server path `/play/tiptop-v2/`. The sandbox supports following/unfollowing synthetic profiles, a newest-first feed with pagination, likes, comments, adding a synthetic post, and reset. State stays in memory and resets on reload. It does not use the Flask backend, local storage, file uploads, or network requests.

## Local Flask application

Open `quickstart.html` for copyable setup commands. Those commands were exercised in a fresh temporary checkout with a fresh virtual environment and synthetic SQLite seed data. The backend remains a local application; this portfolio does not expose or launch it.

## Tests

```sh
node --test play/tiptop-v2/state.test.mjs
node --check play/tiptop-v2/state.mjs
node --check play/tiptop-v2/app.mjs
node --check play/tiptop-v2/quickstart.mjs
```

The sandbox is an independent AI-assisted teaching experience. It must not be described as the FIT1008 coursework application or as the Flask implementation.
