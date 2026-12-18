# Library Hold Shelf Expiry

Use collection dates, open weekdays and holiday closures to compute hold expiries and list items due on a chosen date.

![Sample run from Library Hold Shelf Expiry](docs/demo.webp)

## Run

Install Node.js 22 or newer. Run these commands from the repository root.

```sh
node app.mjs sample.json
```

Replace `sample.json` with a JSON file following the same structure. The app prints a JSON report to standard output.

List open weekdays (Sun through Sat), date-specific closures, and the number of open days each hold lasts. The first eligible day is after readiness, and pickup is allowed through the calculated expiry date. Use YYYY-MM-DD dates. An optional picked_up_on date records an actual pickup through the as_of date, including a recorded pickup after expiry. Use synthetic item IDs or local internal item identifiers and omit patron details.

## Verify

Run `python check.py` with Python 3.11 or newer after the build step when applicable. The check verifies the bundled scenario and confirms that an invalid input returns an error.

## Report field `next_expiry`

Show the next expiry date and all active hold IDs due then, excluding pickups and items due today. JSON input supports UTF-8 with or without a byte order mark.
