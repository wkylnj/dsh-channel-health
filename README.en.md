# Channel health for DSH

**Check which models respond, how long they take, and what they produce — inside DeepSeek Harness.**

[中文](README.md) | English

Channel health adds a native **测活 / Channel health** panel to DSH. Select providers, models and checks, run them together, and watch new results rise to the top. It reuses DSH's registered model adapters, including OpenCode, custom providers and official providers.

Source repository: [wkylnj/dsh-channel-health](https://github.com/wkylnj/dsh-channel-health), released under the [MIT license](LICENSE).

## Five ways to inspect a channel

| Check | Result |
| --- | --- |
| Liveness | Whether the channel produces output and finishes normally, with a stable error code on failure. |
| First response | Separate timings for the first output, including reasoning, and the first visible text. |
| Output speed | Estimated tokens per second from a longer fixed task, provider-reported usage and streaming duration. Missing usage or short samples are marked unavailable. |
| Model fingerprint | Three samples through the same DSH adapter, compared locally against a pinned lmfpd reference bank. |
| Pelican 2D animation | Ask for a looping SVG of a pelican riding a bicycle. Play the result or compare two images side by side, without scoring. |

- Search models, select providers in bulk, and choose checks independently.
- New measurements appear first; retesting a model moves it back to the top.
- Keep the latest result for each check, with independent timestamps.
- Schedule checks every 15 minutes to 7 days, for selected models or all current and future models.
- Use the host's native theme and Chinese or English interface.

Qoder, Trae and WorkBuddy provider families are excluded by default. OpenCode is included. Available models come from the current DSH configuration.

## Install and run

This package runs as a DSH plugin, rather than a standalone CLI. Pick one of the three installation paths.

From npm:

```sh
dsh plugin --profile web add dsh-channel-health
```

From the plugin market (equivalent to installing straight from the repository):

```sh
dsh plugin --profile web add github:wkylnj/dsh-channel-health
```

Or build a local installation archive from this checkout:

```sh
npm ci --ignore-scripts
npm pack
```

In DSH's plugin manager, choose the local-package installation option and provide the absolute path to the generated `dsh-channel-health-<version>.tgz`. Follow the host's refresh or restart instructions.

The source declares Node.js ≥ 22; the plugin has been verified on DSH `0.2.2-rc.5` with Node.js `24.19.0`. Other host versions require compatible plugin APIs.

1. Open the **Channel health** panel in the sidebar.
2. Select models and start with **Liveness** and **First response**.
3. Start the scan and watch the live results.
4. Add speed, fingerprint or pelican checks when needed. Use **Stop** to cancel a scan.

For pelican results, choose **Play animation**, or add two results to comparison. Legacy static SVGs remain available with a legacy label; rerun the check to generate an animated result.

## Scheduling and records

Schedules are disabled by default and run only while DSH is running. A busy scan causes the scheduled round to be skipped, and missed rounds are not replayed after restart.

The panel retains the latest measurement per model and check. It does not provide an archive of every run or a trend chart. Cancelling a scan preserves earlier completed results.

## Requests and interpretation

Checks send real requests through your selected model channels and may consume tokens, credits or quota.

| Selected checks, per model | DSH model requests |
| --- | --- |
| Any combination of liveness, first response and speed | 1 shared request |
| Fingerprint | Up to 3 additional requests |
| Pelican animation | 1 additional request |

Adapter retries can produce additional upstream requests. Limits and quota behavior also depend on the adapter.

Measurements cover the complete channel path: adapter, network, relay and upstream model. Speed depends on streaming behavior and provider usage reporting. Fingerprints indicate behavioral similarity within a fixed reference bank, not authenticated model identity.

The pelican validator checks SVG safety and the presence of a supported automatic native animation loop. It does not judge whether the drawing or movement is correct.

## Data handling

The plugin uses DSH's authenticated APIs and registered adapters. Plugin-generated test prompts go to the channels you select; fingerprint challenges vary randomly. The plugin does not separately read API keys or upload conversation history.

Metrics, schedules and SVG artifacts are stored locally in the active DSH profile's `channel-health/` directory. Fingerprint analysis uses a local reference bank. Reasoning text is not persisted. SVG previews use an isolated image context, rejecting scripts, external references and embedded raster images.

## Development

Native JavaScript ESM, with no build step.

```sh
npm ci --ignore-scripts
npm test
npm run check
npm pack --dry-run
```

Regression tests use simulated channels and make no real model requests.

See [contributing](CONTRIBUTING.md), the [changelog](CHANGELOG.md), and the [release and catalog guide](docs/RELEASING.md).

Fingerprinting uses [lmfpd / lmfpd-sdk](https://lm.ikale.io/docs/en/sdk/); SVG XML parsing uses [saxes](https://github.com/lddubeau/saxes). Dependency licenses remain with their distributions.
