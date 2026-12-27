# TraceTide

[![Tests](https://github.com/Moses0305/TraceTide/actions/workflows/test.yml/badge.svg)](https://github.com/Moses0305/TraceTide/actions/workflows/test.yml)

**Did the water level hold steady, or did the sensor stop updating?** TraceTide flags suspicious intervals in a single sensor stream so you can compare them against field notes and device logs. Use the browser for visual review or the Node.js CLI for repeatable checks. Both use the same detector.

[Open the interactive demo](https://moses0305.github.io/TraceTide/) · [Download the sample CSV](sample.csv) · [Read the example report](docs/report.md)

![TraceTide showing a missing interval between two spikes and a flatline](docs/dashboard.png)

## Try a review in one minute

Choose **Start tour** below the graph to walk through all four flags. Hover or tap to read a value, or use the slider with the arrow keys. The striped area marks missing readings. The purple line highlights identical values.

1. Select the amber **Gap** event. The last reading before the break was at 07:16 UTC. The next arrived at 07:26. At one reading per minute, that leaves nine missing observations.
2. Select **Flatline**. The water level reads 58.2 cm for 16 consecutive samples. Check the sensor resolution and field notes before treating that as a fault.
3. Change the spike threshold from 5 to 50 and apply the rules. The two spikes drop out of the queue. Export the remaining flags as Markdown.

The example is synthetic. No field measurements or credentials are included. CSV imports are processed locally in memory.

## Explore the field guide

The [field guide](https://moses0305.github.io/TraceTide/#guide) contains five synthetic studies. Choose a card to compare the default analysis with one adjusted setting. You can print the card or replace the current stream with the example for replay. Opening a card leaves your current readings intact.

| Case                                                                | What to look for                                           |
| ------------------------------------------------------------------- | ---------------------------------------------------------- |
| [One high point](https://moses0305.github.io/TraceTide/#case-spike) | Raising the threshold filters out the peak.                |
| [Lost minutes](https://moses0305.github.io/TraceTide/#case-gap)     | The expected interval changes the interpretation of a gap. |
| [Still water](https://moses0305.github.io/TraceTide/#case-flatline) | A longer run requirement ignores a short plateau.          |
| [A new level](https://moses0305.github.io/TraceTide/#case-step)     | A sustained step does not meet the return condition.       |
| [Brief dip](https://moses0305.github.io/TraceTide/#case-dip)        | A lower threshold reveals a downward spike.                |

The contact postcard opens a draft in your email app. It includes only the text and name you enter.

## Run locally

Use Node.js 22 or later. No package installation or API keys are required.

```sh
git clone https://github.com/Moses0305/TraceTide.git
cd TraceTide
npm test
npm start
```

Visit [localhost on port 4173](http://127.0.0.1:4173). The server only serves the dashboard files. For batch processing, run the CLI directly.

```sh
node cli.js sample.csv > review.md
node cli.js sample.csv --interval=60 --delta=5 --run=5 --json > review.json
```

JSON includes settings, counts, UTC timestamps and zero-based row indices for each event. Invalid inputs produce an error on stderr and a nonzero exit status.

## Bring your own readings

Use two unquoted columns, one sensor and a consistent unit. Timestamps must increase strictly and use UTC with optional millisecond precision. Supply 3–50,000 readings. The browser limits uploads to 5 MB.

```csv
timestamp,value
2026-06-14T06:00:00Z,57.7
2026-06-14T06:01:00Z,58.1
2026-06-14T06:02:00Z,58.6
```

| Rule     | Default        | What triggers it                                                                                                            |
| -------- | -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Gap      | 60 seconds     | Elapsed time exceeds 1.5 expected intervals. Round the elapsed interval count and subtract one to estimate missing samples. |
| Spike    | 5 sensor units | A reading differs from both neighbors by at least the threshold, and those neighbors differ by at most half the threshold.  |
| Flatline | 5 readings     | Consecutive equal numeric values reach the configured length.                                                               |

Gaps split runs and prevent comparisons across outages. The algorithm does not interpolate missing data. A sustained level shift does not count as a one-sample spike. Legitimate steady signals and rounded measurements can trigger flatlines. Irregularly sampled data needs different gap rules.

## Project map

- [analyze.js](analyze.js) validates CSV, locates events and formats reports.
- [app.js](app.js) draws the SVG timeline, connects events to samples and handles imports. Playback advances at 2, 10 or 25 readings per second regardless of timestamp spacing.
- [cli.js](cli.js) runs the same checks without a browser.
- [analyze.test.js](analyze.test.js) covers thresholds, missing intervals, edge cases and malformed input.

Built by [Moses Andrew Salivio](https://moses-andrew-salivio.vercel.app/).
