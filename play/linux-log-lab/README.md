# Log Field Notes

A static browser playground that parses a small synthetic `key=value` log format. It is an independent teaching experiment connected to the Linux Log Analysis portfolio case study; it does not reproduce the FIT2109 shell script.

## Run locally

From the portfolio repository root:

```sh
python3 -m http.server 5058
```

Open the local preview server path `/play/linux-log-lab/`. No package installation, backend, network request or database is required. The browser processes the text locally and keeps no saved copy.

## Use

The initial sample contains six invented records. Choose a level, enter a partial service name or search across fields, then inspect counts and matching rows. Edit a line to see validation feedback. `Reset sample` restores the example.

Each non-empty line needs timezone-aware ISO date-time `timestamp`, `level`, `service`, `host` and `event` fields. Values containing spaces may use single or double quotes. Supported levels are `debug`, `info`, `notice`, `warning`, `error` and `critical`. The analyzer accepts up to 1,000 lines and 200,000 characters; it reports malformed records and omits them from summaries. “Failed-login events” is a literal count of events named `login_failed` or `authentication_failed`, not a security judgment.

## Verify

```sh
node --test play/linux-log-lab/analyzer.test.mjs
node --check play/linux-log-lab/analyzer.mjs
node --check play/linux-log-lab/app.mjs
git diff --check
```

The tests use only synthetic text. The experiment reads no local files, executes no shell commands, contacts no endpoint and does not claim to parse arbitrary Linux or syslog formats.
