# Compaction Model

A native Pi Roam plugin that routes context compaction to a dedicated model and automatically falls back to the active conversation model when necessary.

## Features

- **Follow main model**: leaves Pi Roam's native compaction flow untouched.
- **Dedicated model**: uses Pi's model picker and an independent thinking level for summarization.
- **Automatic fallback**: returns control to native compaction when the selected model is missing, authentication fails, the request fails, or the response is not a valid text summary.
- **Trigger filters**: independently enable manual, automatic-threshold, and overflow-recovery compaction.
- **Custom compaction threshold**: optionally trigger compaction at the lower of a fixed token count and a percentage of the current main model's context window, without choosing a threshold model.
- **Settings-menu UI**: configured from your Pi Roam settings, not from a conversation command.
- **Localization**: English and Simplified Chinese (`zh-CN` and `zh-Hans`).
- **No credential storage**: requests use the model providers and credentials already configured in Pi Roam.

## Install

This is the [petealbertson fork](https://github.com/petealbertson/pi-roam-compaction-model) of [Caismis’s MIT-licensed plugin](https://github.com/Caismis/pi-roam-compaction-model). It retains the original identity, `compaction.roam`, and settings schema. Use one source at a time, not both. The upstream npm package is not this fork.

From a local checkout of this fork (plugin sources only, without development node_modules):

```sh
pi-roam plugin install /path/to/pi-roam-compaction-model
```

Then apply the plugin changes and restart any running session workers when Pi asks.

## Configure

1. Open your personal settings in Pi Roam.
2. Select **Compaction model**.
3. Choose **Follow main model** or **Use dedicated model**.
4. In dedicated mode, select a model and thinking level.
5. Select the compaction reasons that should use the dedicated model.

Turning all three reasons off pauses routing while preserving the model selection.

To use a custom compaction threshold (in either model mode):

1. Turn on **Custom compaction threshold**.
2. Set **Context size (tokens)** and **Context percentage (%)** (1–100), then press Enter or **Save**.
3. Pi compacts once the context passes the lower of the two thresholds for the current main model's context window. Changing the main model recomputes the percentage automatically.

## Behavior

With **Custom compaction threshold** on, the plugin contributes a threshold-only `compaction.modelOverrides` entry for the main model to Pi's `HarnessSettings` (`reserveTokens = contextWindow - min(tokens, floor(contextWindow * percent / 100))`, `backgroundTokens: 0`, leaving native `keepRecentTokens` and enabled policy intact). Threshold compaction then runs through Durable's native `threshold` compaction and honors the plugin's **Applies to** routing (`threshold` reason). Models other than the main model keep Pi's native threshold policy. Turning the switch off removes the override entirely.

Pi Roam still selects the compaction range, preserves recent context, and places the resulting summary. In dedicated mode this plugin replaces only the summarization request.

A dedicated-model failure returns control to Pi Roam's native compaction task, which uses the conversation's current main model and its normal retry behavior. User cancellation is not treated as a model failure and never triggers another summarization request.

If the selected model and thinking level are identical to the conversation's, the plugin leaves the request to native compaction directly.

The dedicated model does not have to be a model in use in the session: when it is absent from the harness's `Models`, the plugin resolves it from the model providers the session's agents may Use (via `WorkerDefinitions`, `ModelProviderCode` and the provider's `authorize`).

The dedicated model's context window must be large enough for the serialized conversation. If it cannot handle the request, fallback applies.

Avoid running another plugin that returns a summary from Durable's `CompactionTask.beforeCompact` hook for the same conversations. Durable uses the first explicit hook decision.

## Compatibility

- Pi Roam `1.12.0` (tested target)
- Node.js `>=26.15.1`

The picker uses the public `useWorkspace` and `useSessionModels` hooks. Global's lookup sentinel is not a session admission ID. We resolve it first and show models available to new sessions there. A particular worker may have different access; authorization is still checked for each request.

**Upgrade audit:** The web facet declares no private catalog remotes. For out-of-session chat models the worker still mirrors the private `worker-definitions` v1 contract and recognizes the provider refusal codes `pi.providers.not-offered` and `pi.providers.stale`. The public session definition lacks the revision needed to authorize configured models; the typed worker API is for image and classifier models. Do not drop the revision check. Recheck this adapter, provider stream dispatch and secret redaction against each new Roam version.

The summary prompts and transcript serialization mirror Pi Durable 1.10.0's native implementation because neither is exported through Roam's worker API. Review them when upgrading Pi Roam.

## Develop

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run test:page
```

The component tests use real Chromium (on PATH or set `CHROMIUM_BIN`) and a disposable test server. They stage only plugin sources and component tests so Roam does not resolve facet imports through the checkout's node_modules. No extra launcher is used by the installed plugin.

The Durable harness tests use scripted providers, not external inference. For a separate live check on an authorized test installation, use a different main model, select Goa → GPT-6.1-Terra and an independent thinking level, enable manual compaction, then compact a synthetic conversation. Verify the dedicated request and a usable summary, not just completion (native fallback can also complete). Confirm the main model and its thinking level remain unchanged. Never publish credentials or transcript logs.

## License

MIT
