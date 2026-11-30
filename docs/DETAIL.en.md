# Channel health

Open **Channel health** in the DSH sidebar. Select providers or individual models and choose the checks to run. Discovery uses the DSH catalog, including OpenCode and official and custom providers; it excludes the Qoder, Trae and WorkBuddy families by default.

- **Liveness** sends a real request and checks that it produces output and ends normally.
- **First token** shows time to the first output, including reasoning, and to the first visible text separately.
- **Output speed** estimates tokens per second from reported usage during a longer prompt. Missing usage or a short stream is shown as unavailable.
- **Fingerprint** makes up to three requests via DSH and uses the local [lmfpd](https://lm.ikale.io/docs/en/sdk/) reference bank. A match is not proof of model identity.
- **Pelican 2D animation** asks the model to draw a cycling pelican with turning wheels and pedaling legs. It checks for safe SVG and supported native geometric or transform loops (`animate` or `animateTransform`) without scoring the artwork or its motion. Select **Play animation** or compare two results side by side. Older SVGs remain viewable but were not checked for animation; run the check again for a new result.

Periodic checks are off by default. Set an interval of 15 minutes to 7 days and select fixed targets or **All models** (which also includes models added later). Runs require DSH to be running. A slot is skipped when another batch is running, and missed runs do not replay after restart. The latest result is kept separately for each model and check.

The estimated request count is the number of DSH calls: one shared basic probe, up to three fingerprint calls, and one pelican call per selected model. Channel adapters determine upstream retries and actual token limits. These calls can consume provider quota.
