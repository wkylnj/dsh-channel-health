window.__ModuleLoader__.load({
  id: 'dsh-channel-health',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useId, useMemo, useRef, useState } = React
    const NS = 'channel-health'
    const API = './api/channel-health/'
    const STORE_KEY = 'dsh-channel-health.selection'
    const CHECK_STORE_KEY = 'dsh-channel-health.checks'
    const CHECKS = ['liveness', 'ttft', 'speed', 'fingerprint', 'pelican']
    const DEFAULT_CHECKS = CHECKS.slice(0, 2)
    const ERROR_LABEL = {
      offline: 'eOffline', invalid_response: 'eResponse', unauthorized: 'eAuth', forbidden: 'eAuth',
      http_401: 'eAuth', http_403: 'eAuth', http_404: 'eRoute', http_429: 'eRate', rate_limited: 'eRate',
      scan_busy: 'eBusy', run_not_active: 'eRunMissing', monitor_stopped: 'eStopped',
      artifact_not_found: 'eArtifact', invalid_svg: 'eSvg', svg_missing: 'eSvg', svg_invalid: 'eSvg',
      svg_unsafe: 'eSvg', svg_not_animated: 'eSvgNoAnimation', svg_too_large: 'eSvg', artifact_write_failed: 'eArtifactWrite',
      catalog_unavailable: 'eCatalog', invalid_targets: 'eTargets', target_not_found: 'eTargets', some_targets_missing: 'eTargets',
      no_targets: 'chooseTargets', too_many_targets: 'eLimit', invalid_checks: 'eChecks', no_checks: 'chooseChecks',
      invalid_schedule: 'eSchedule', schedule_write_failed: 'eScheduleWrite',
      invalid_json: 'eRequest', content_type: 'eRequest', body_too_large: 'eRequest', internal: 'eInternal',
      timeout: 'eTimeout', stalled: 'eStalled', probe_failed: 'eProvider', empty_output: 'eEmpty', incomplete: 'eIncomplete',
      output_usage_missing: 'eUsage', stream_sample_too_short: 'eShort',
      fingerprint_unavailable: 'eFingerprint', fingerprint_inconclusive: 'eInconclusive', fingerprint_truncated: 'eInconclusive',
      aborted: 'cancelled', cancelled: 'cancelled',
    }
    const zh = {
      panel: '测活', title: '渠道测活', subtitle: '检查模型可用性、响应速度和输出。', dateLocale: 'zh-CN',
      manual: '手动测活', targets: '选择模型', results: '实时结果', probes: '检测项目',
      selectAll: '全选', clearAll: '清空', refresh: '刷新目录', refreshing: '正在刷新',
      start: '开始测活', starting: '正在提交', stop: '停止测活', stopping: '正在提交停止请求',
      running: '运行中', cancelling: '正在停止', idle: '空闲', connecting: '正在连接', offline: '连接异常',
      queued: '待检测', done: '已完成', cancelled: '已取消', skipped: '已跳过', failed: '失败',
      ok: '成功', unavailable: '不可用', generated: '检测到循环动画', legacyPelican: '旧版 SVG', untested: '暂无结果',
      sourceManual: '手动', sourceScheduled: '计划', lastRun: '上次执行', progress: '测活进度',
      progressCount: "{done} / {total} 个模型", startedAt: '开始于', endedAt: '结束于',
      catalogLoading: '正在读取渠道和模型…', catalogError: '无法读取模型目录',
      emptyCatalog: '暂无可测模型。配置模型渠道后可刷新目录。', emptyProvider: '此渠道没有可测模型。',
      models: "{count} 个模型", selected: "已选 {count} 个",
      selectProvider: "选择 {name} 的全部模型",
      modelSearch: '搜索渠道或模型', noModelsMatched: '没有匹配的渠道或模型。',
      selectMatched: '勾选匹配项', clearMatched: '取消匹配项', selectProviderMatches: "选择 {name} 的匹配模型",
      previousResult: '上次结果', pendingCheck: '本轮待测',
      compareAdd: '加入对比', compareRemove: '移出对比', compareView: '对比 SVG',
      compareTitle: '鹈鹕对比', compareCount: "已选 {count} / 2 幅",
      compareClear: '清空对比', staleManual: "{count} 个已选模型不在当前目录中，请刷新目录或移除它们。",
      chooseTargets: '请选择至少一个模型。', chooseChecks: '请选择至少一项检测。',
      overLimit: "单次最多检测 {limit} 个模型。", staleTargets: "{count} 个计划模型不在当前目录中。",
      removeStale: '移除缺失模型', estimate: "预计最多 {count} 次模型请求",
      estimateRound: "按当前目录估算，每轮最多 {count} 次模型请求",
      estimateUnknown: '目录未就绪，暂无法估算请求数。',
      probeCost: "存活、首响应和速度共享 1 次请求；每个模型的指纹用 {count} 次请求，鹈鹕用 1 次。",
      liveness: '存活', ttft: '首响应（TTFT）', speed: '生成速度', fingerprint: '模型指纹', pelican: '鹈鹕 2D 动画',
      firstToken: '首 token', firstText: '首段文本', elapsed: '用时', outputTokens: "输出 {count} 个 token",
      perSecond: "{value} token/s", milliseconds: "{value} 毫秒", seconds: "{value} 秒",
      similarity: "相似度 {score}", samples: "样本 {used} / {total}",
      fingerprintNote: '相似度不代表模型身份。', noMatches: '没有相似候选。',
      pelicanNote: '内容由模型生成，效果以播放为准，不评分。', preview: '播放动画', previewTitle: '鹈鹕预览',
      legacyPelicanNote: '旧版 SVG 未验证动画。选中该模型，勾选「鹈鹕 2D 动画」，再点「开始测活」。',
      previewLegacy: '预览旧图', previewImage: '模型生成的鹈鹕动画', previewLegacyImage: '模型生成的旧版鹈鹕图像',
      previewLoading: '正在读取预览…', close: '关闭',
      stateError: '无法更新检测状态', stateStale: '下方显示最近一次读取的数据。', retry: '重试',
      loadingResults: '正在读取检测状态…', waitingResults: '正在等待首批结果…',
      emptyResults: '还没有检测结果。选择模型后，点击「开始测活」。',
      search: '按渠道或模型筛选', allResults: '全部', issueResults: '有异常', noFiltered: '没有结果符合当前筛选。',
      schedule: '计划测活', scheduleOn: '已启用', scheduleOff: '未启用', enable: '启用计划测活', disable: '关闭计划测活',
      interval: '间隔（分钟）', intervalRange: "允许 {min}–{max} 分钟。",
      scope: '执行范围', scopeAll: '全部当前及未来模型', scopeSelected: '指定模型',
      copyManual: '使用手动选择', nextRun: '下次执行', noNextRun: '待安排',
      save: '保存计划', saving: '正在保存', unsaved: '有未保存的修改', scheduleSaved: '计划已保存。',
      scanAccepted: "已提交，等待检测 {total} 个模型。", cancelAccepted: '已请求停止。',
      scanError: '无法开始测活', cancelError: '无法停止测活', scheduleError: '无法保存计划',
      eOffline: '无法连接到服务。', eResponse: '服务返回了无法识别的数据。', eAuth: '会话未授权或已过期，请重新登录。',
      eRoute: '找不到测活接口。', eRate: '请求过于频繁，请稍后重试。', eBusy: '已有测活在运行，请等待或停止本轮。',
      eRunMissing: '该轮测活已结束或不再是当前任务。', eStopped: '测活服务已停止，请刷新页面后重试。',
      eArtifact: '预览不存在或已过期。', eSvg: '没有可安全显示的 SVG。', eSvgNoAnimation: '模型返回了 SVG，但没有受支持的自动循环动画。', eArtifactWrite: '无法保存预览文件。',
      eCatalog: '渠道目录不可用，稍后可手动刷新。', eLimit: '模型数量超过单次上限。',
      eTargets: '模型选择无效或部分模型不在目录中。', eInterval: '间隔必须是允许范围内的整数。',
      eChecks: '检测项目无效。', eSchedule: '计划设置无效。', eScheduleWrite: '服务无法保存计划。',
      eRequest: '提交的参数无效。', eInternal: '服务出错，请稍后重试。',
      eTimeout: '请求超时。', eStalled: '模型停止输出，请求已中止。', eProvider: '模型请求失败。', eEmpty: '模型没有输出。', eIncomplete: '模型输出不完整。',
      eUsage: '未获得 token 用量，无法计算速度。', eShort: '流式输出过短，无法估算速度。',
      eFingerprint: '指纹检测不可用。', eInconclusive: '指纹样本不足以比较。',
      eUnknown: "操作未完成，请稍后重试。", eUnknownCode: "操作未完成（{code}）。",
      problem: "{prefix}：{message}",
      latestResultsNote: '每个检测项显示最近一次结果，可能来自不同轮次。',
    }
    const en = {
      latestResultsNote: 'Each check shows its latest result, which may come from a different run.',
      panel: 'Health', title: 'Channel Health', subtitle: 'Check model availability, response speed, and output.', dateLocale: 'en',
      manual: 'Manual probe', targets: 'Select models', results: 'Live results', probes: 'Checks',
      selectAll: 'Select all', clearAll: 'Clear', refresh: 'Refresh catalog', refreshing: 'Refreshing',
      start: 'Run probe', starting: 'Submitting', stop: 'Stop probe', stopping: 'Requesting stop',
      running: 'Running', cancelling: 'Stopping', idle: 'Idle', connecting: 'Connecting', offline: 'Connection issue',
      queued: 'Queued', done: 'Finished', cancelled: 'Cancelled', skipped: 'Skipped', failed: 'Failed',
      ok: 'OK', unavailable: 'Unavailable', generated: 'Loop detected', legacyPelican: 'Older SVG', untested: 'No result yet',
      sourceManual: 'Manual', sourceScheduled: 'Scheduled', lastRun: 'Last run', progress: 'Probe progress',
      progressCount: "{done} / {total} models", startedAt: 'Started', endedAt: 'Ended',
      catalogLoading: 'Loading channels and models…', catalogError: 'Could not read the catalog',
      emptyCatalog: 'No models to check. Configure a channel, then refresh the catalog.', emptyProvider: 'No models to check on this channel.',
      models: "{count} models", selected: "{count} selected",
      selectProvider: "Select all models on {name}",
      modelSearch: 'Search channels or models', noModelsMatched: 'No channels or models match.',
      selectMatched: 'Select matches', clearMatched: 'Deselect matches', selectProviderMatches: "Select matching models on {name}",
      previousResult: 'Previous result', pendingCheck: 'Awaiting this run',
      compareAdd: 'Add to comparison', compareRemove: 'Remove from comparison', compareView: 'Compare SVGs',
      compareTitle: 'Pelican comparison', compareCount: "{count} / 2 selected",
      compareClear: 'Clear comparison', staleManual: "{count} selected models are missing. Refresh the catalog or remove them.",
      chooseTargets: 'Select at least one model.', chooseChecks: 'Select at least one check.',
      overLimit: "Each run can check up to {limit} models.",
      staleTargets: "Scheduled models missing from the current catalog: {count}.",
      removeStale: 'Remove missing models', estimate: "Up to {count} model requests",
      estimateRound: "Up to {count} model requests per run with the current catalog",
      estimateUnknown: 'Request estimate unavailable until the catalog loads.',
      probeCost: "Liveness, first response, and speed share one request. Fingerprinting uses {count} and Pelican uses one per model.",
      liveness: 'Liveness', ttft: 'First response (TTFT)', speed: 'Generation speed', fingerprint: 'Model fingerprint', pelican: 'Pelican 2D animation',
      firstToken: 'First token', firstText: 'First text', elapsed: 'Elapsed', outputTokens: "{count} output tokens",
      perSecond: "{value} tokens/s", milliseconds: "{value} ms", seconds: "{value} s",
      similarity: "Similarity {score}", samples: "Samples {used} / {total}",
      fingerprintNote: 'Similarity does not establish model identity.', noMatches: 'No similar candidates.',
      pelicanNote: 'Model-generated artwork; preview to see the motion. Not scored.', preview: 'Play animation', previewTitle: 'Pelican preview',
      legacyPelicanNote: 'This SVG predates the animation check. Select this model and Pelican 2D animation, then run the probe again.',
      previewLegacy: 'Preview older SVG', previewImage: 'Model-generated Pelican animation', previewLegacyImage: 'Older model-generated Pelican image',
      previewLoading: 'Loading preview…', close: 'Close',
      stateError: 'Could not update probe status', stateStale: 'Showing the last data received.', retry: 'Retry',
      loadingResults: 'Loading probe status…', waitingResults: 'Waiting for the first results…',
      emptyResults: 'No results yet. Select models, then choose Run probe.',
      search: 'Filter by channel or model', allResults: 'All', issueResults: 'Issues', noFiltered: 'No results match the filters.',
      schedule: 'Scheduled probes', scheduleOn: 'Enabled', scheduleOff: 'Disabled', enable: 'Enable scheduled probes', disable: 'Turn off scheduled probes',
      interval: 'Interval (minutes)', intervalRange: "Allowed range: {min}–{max} minutes.",
      scope: 'Run on', scopeAll: 'All current and future models', scopeSelected: 'Specific models',
      copyManual: 'Use manual selection', nextRun: 'Next run', noNextRun: 'Not yet scheduled',
      save: 'Save schedule', saving: 'Saving', unsaved: 'Unsaved changes', scheduleSaved: 'Schedule saved.',
      scanAccepted: "Probe accepted. Models to check: {total}.", cancelAccepted: 'Stop requested.',
      scanError: 'Could not start the probe', cancelError: 'Could not stop the probe', scheduleError: 'Could not save the schedule',
      eOffline: 'Unable to reach the service.', eResponse: 'The service returned an unexpected response.',
      eAuth: 'This session is unauthorized or expired. Sign in again.', eRoute: 'The probe API could not be found.',
      eRate: 'Too many requests. Try again later.', eBusy: 'A probe is already running. Wait for it or stop it.',
      eRunMissing: 'That run has ended or is no longer active.', eStopped: 'The probe service stopped. Reload the page and try again.',
      eArtifact: 'The preview is missing or has expired.', eSvg: 'No SVG could be displayed safely.', eSvgNoAnimation: 'The SVG has no supported auto-looping animation.', eArtifactWrite: 'Could not save the preview file.',
      eCatalog: 'The channel catalog is unavailable. Try refreshing later.', eLimit: 'The number of models exceeds the per-run limit.',
      eTargets: 'The model selection is invalid or some models are missing.', eInterval: 'Enter a whole number within the allowed interval.',
      eChecks: 'The requested checks are invalid.', eSchedule: 'The schedule settings are invalid.', eScheduleWrite: 'The service could not save the schedule.',
      eRequest: 'The submitted arguments are invalid.', eInternal: 'The service encountered an error. Try again later.',
      eTimeout: 'The request timed out.', eStalled: 'The model stopped producing output; the request was aborted.', eProvider: 'The model request failed.', eEmpty: 'The model returned no output.',
      eIncomplete: 'The model output was incomplete.', eUsage: 'Cannot calculate speed without token usage.',
      eShort: 'Too little streaming output to estimate speed.', eFingerprint: 'Fingerprinting is unavailable.',
      eInconclusive: 'The fingerprint samples were insufficient for comparison.',
      eUnknown: "The operation did not complete. Try again later.", eUnknownCode: "The operation did not complete ({code}).",
      problem: "{prefix}: {message}",
    }

    const CSS = `
      .ch-root {
        --ch-bg:var(--dsw-alias-bg-base); --ch-surface:var(--dsw-alias-bg-layer-1,var(--ch-bg));
        --ch-label:var(--dsw-alias-label-primary); --ch-muted:var(--dsw-alias-label-secondary);
        --ch-border:var(--dsw-alias-border-l1); --ch-control:var(--dsw-alias-border-l2,var(--ch-border));
        --ch-brand:var(--dsw-alias-brand-primary); --ch-ok:var(--dsw-alias-state-success-primary,var(--ch-label));
        --ch-error:var(--dsw-alias-state-error-primary,var(--ch-label));
        --ch-s1:.25rem; --ch-s2:.5rem; --ch-s3:.75rem; --ch-s4:1rem; --ch-s5:1.25rem;
        --ch-radius:.75rem; --ch-pill:999px; --ch-caption:.8125rem; --ch-title:1.125rem;
        --ch-fast:120ms; --ch-row:2rem;
        height:100%; min-height:0; min-width:0; display:flex; flex-direction:column; overflow:auto;
        container-type:inline-size; background:var(--ch-bg); color:var(--ch-label); font-size:var(--ch-caption);
        line-height:1.5; font-variant-numeric:tabular-nums; overflow-wrap:anywhere;
      }
      .ch-root *,.ch-root *::before,.ch-root *::after{box-sizing:border-box}
      .ch-root [hidden]{display:none!important}
      .ch-root h1,.ch-root h2,.ch-root h3,.ch-root p,.ch-root dl,.ch-root dd{margin:0}
      .ch-root h1{font-size:var(--ch-title);font-weight:650}
      .ch-root h2,.ch-root h3,.ch-root legend{font-size:1em;font-weight:650}
      .ch-head{padding:var(--ch-s3) var(--ch-s5);border-bottom:1px solid var(--ch-border)}
      .ch-head,.ch-row,.ch-actions{display:flex;align-items:center;gap:var(--ch-s2);flex-wrap:wrap}
      .ch-between{justify-content:space-between}
      .ch-head>div,.ch-row>div{min-width:0}
      .ch-muted{color:var(--ch-muted)}
      .ch-body{display:grid;grid-template-columns:minmax(15rem,min(34%,21rem)) minmax(0,1fr);flex:1;min-height:0}
      .ch-left,.ch-right{min-width:0;min-height:0;overflow:auto;padding:var(--ch-s4) var(--ch-s5)}
      .ch-left{border-inline-end:1px solid var(--ch-border)}
      .ch-stack,.ch-panel,.ch-list{display:grid;gap:var(--ch-s3);align-content:start;min-width:0}
      .ch-panel{padding:var(--ch-s3);border:1px solid var(--ch-border);border-radius:var(--ch-radius);background:var(--ch-surface)}
      .ch-root :is(button,input,summary){font:inherit}
      .ch-root :is(button,input,summary):focus-visible{outline:2px solid var(--ch-brand);outline-offset:2px}
      .ch-root button,.ch-root summary{cursor:pointer}
      .ch-root button:disabled{opacity:.55;cursor:not-allowed}
      .ch-btn{appearance:none;min-height:var(--ch-row);padding:var(--ch-s1) var(--ch-s3);border-radius:var(--ch-pill);border:1px solid var(--ch-control);background:var(--ch-bg);color:var(--ch-label);transition:transform var(--ch-fast) ease}
      .ch-btn:hover:not(:disabled),.ch-provider-toggle:hover{background:var(--dsw-alias-interactive-bg-hover,var(--ch-surface))}
      .ch-btn:active:not(:disabled){transform:scale(.97)}
      .ch-btn.ch-primary,.ch-btn[aria-pressed=true]{background:color-mix(in srgb,var(--ch-brand) 13%,var(--ch-bg));color:var(--ch-brand);border-color:transparent;font-weight:600}
      .ch-pill{--ch-tone:var(--ch-muted);display:inline-flex;align-items:center;gap:var(--ch-s1);width:fit-content;max-width:100%;padding:0 var(--ch-s2);border-radius:var(--ch-pill);color:var(--ch-label);background:color-mix(in srgb,var(--ch-tone) 11%,transparent);font-weight:550}
      .ch-pill[class*=ch-tone-]::before{content:'';width:.375rem;height:.375rem;flex:none;border-radius:50%;background:var(--ch-tone)}
      .ch-tone-brand{--ch-tone:var(--ch-brand)} .ch-tone-ok{--ch-tone:var(--ch-ok)} .ch-tone-error{--ch-tone:var(--ch-error)}
      .ch-warning{color:var(--ch-label);border-inline-start:2px solid var(--ch-error);padding-inline-start:var(--ch-s2)}
      .ch-active-strip{display:grid;gap:var(--ch-s1);padding:var(--ch-s2) var(--ch-s5);border-bottom:1px solid var(--ch-border)}
      .ch-root fieldset{border:0;margin:0;min-width:0;padding:0}
      .ch-root legend{padding:0;margin-bottom:var(--ch-s1)}
      .ch-checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(7rem,100%),1fr));gap:var(--ch-s1) var(--ch-s2)}
      .ch-check{min-width:0;min-height:1.75rem;display:flex;align-items:center;gap:var(--ch-s2);cursor:pointer}
      .ch-root input:is([type=checkbox],[type=radio]){accent-color:var(--ch-brand);flex:none;margin:0}
      .ch-input{width:100%;min-width:0;min-height:var(--ch-row);padding:var(--ch-s1) var(--ch-s4);border:1px solid var(--ch-control);border-radius:var(--ch-pill);background:var(--ch-bg);color:var(--ch-label)}
      .ch-provider-list{max-height:16rem;overflow:auto;padding:var(--ch-s1);border:1px solid var(--ch-border);border-radius:var(--ch-radius);background:var(--ch-bg)}
      .ch-provider+.ch-provider{border-top:1px solid var(--ch-border)}
      .ch-provider-head{display:flex;align-items:center;gap:var(--ch-s2);padding-inline-start:var(--ch-s2)}
      .ch-provider-toggle{display:flex;align-items:center;gap:var(--ch-s2);flex:1;min-width:0;min-height:var(--ch-row);border:0;border-radius:var(--ch-radius);padding:var(--ch-s1) var(--ch-s2);background:transparent;color:var(--ch-label);text-align:start}
      .ch-provider-toggle::before{content:'';border:solid currentColor;border-width:0 1.5px 1.5px 0;width:.4rem;height:.4rem;flex:none;transform:rotate(-45deg)}
      .ch-provider-toggle[aria-expanded=true]::before{transform:rotate(45deg)}
      .ch-provider-toggle strong{flex:1;min-width:0;overflow-wrap:anywhere}
      .ch-model-list{padding:0 var(--ch-s2) var(--ch-s2) var(--ch-s4)}
      .ch-empty{padding:var(--ch-s5);color:var(--ch-muted);text-align:center}
      .ch-summary{padding:var(--ch-s3);font-weight:650}
      .ch-summary>.ch-pill{margin-inline-start:var(--ch-s2)}
      .ch-root fieldset.ch-settings{display:grid;gap:var(--ch-s3);padding:0 var(--ch-s3) var(--ch-s3)}
      .ch-next{padding:0 var(--ch-s3) var(--ch-s3)}
      .ch-details{border:1px solid var(--ch-border);border-radius:var(--ch-radius);background:var(--ch-surface)}
      .ch-filter{display:flex;align-items:center;gap:var(--ch-s2);flex-wrap:wrap}
      .ch-filter .ch-input{flex:1 1 13rem}
      .ch-progress{appearance:none;width:100%;height:.375rem;border:0;border-radius:var(--ch-pill);background:var(--ch-border);overflow:hidden;accent-color:var(--ch-brand)}
      .ch-progress::-webkit-progress-bar{background:var(--ch-border)}
      .ch-progress::-webkit-progress-value{background:var(--ch-brand)}
      .ch-progress::-moz-progress-bar{background:var(--ch-brand)}
      .ch-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(9rem,100%),1fr));gap:var(--ch-s2)}
      .ch-metric{min-width:0;padding:var(--ch-s2);border-radius:var(--ch-radius);background:var(--ch-bg)}
      .ch-metric dt{font-weight:650;margin-bottom:var(--ch-s1)}
      .ch-metric ul{margin:var(--ch-s1) 0;padding-inline-start:var(--ch-s4)}
      .ch-metric .ch-btn{margin-block:var(--ch-s1)}
      .ch-run-time{display:flex;flex-wrap:wrap;gap:var(--ch-s1) var(--ch-s3)}
      .ch-preview{width:min(42rem,calc(100% - 2rem));max-height:calc(100% - 2rem);padding:var(--ch-s4);border:1px solid var(--ch-control);border-radius:var(--ch-radius);background:var(--dsw-alias-bg-overlay,var(--ch-bg));color:var(--ch-label);overflow:auto}
      .ch-preview[open]{display:grid;gap:var(--ch-s3)}
      .ch-preview.ch-comparison{width:min(74rem,calc(100% - 2rem))}
      .ch-preview-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(19rem,100%),1fr));gap:var(--ch-s3);align-items:start}
      .ch-preview-grid .ch-panel{background:var(--ch-bg)}
      .ch-preview::backdrop{background:var(--dsw-alias-bg-mask-1,color-mix(in srgb,var(--ch-label) 40%,transparent))}
      .ch-preview img{display:block;margin:auto;max-width:100%;max-height:65vh;object-fit:contain}
      @container (max-width:44rem){
        .ch-body{display:block;flex:0 0 auto}
        .ch-active-strip{padding-inline:var(--ch-s3)}
        .ch-left,.ch-right{overflow:visible;padding:var(--ch-s3)}
        .ch-left{border-inline-end:0;border-bottom:1px solid var(--ch-border)}
      }
      @media (pointer:coarse){.ch-root{--ch-row:2.75rem}.ch-check{min-height:var(--ch-row)}}
      @media (prefers-reduced-motion:reduce){.ch-btn{transition:none}.ch-btn:active:not(:disabled){transform:none}}
    `

    const keyOf = (provider, model) => JSON.stringify([provider, model])
    const keysOf = targets => new Set(targets.map(({ provider, model }) => keyOf(provider, model)))
    const targetsOf = keys => [...keys].map(key => {
      const [provider, model] = JSON.parse(key)
      return { provider, model }
    })
    const sourceLabel = source => source === 'scheduled' ? 'sourceScheduled' : 'sourceManual'
    const checkStatus = { ok: 'ok', error: 'failed', unavailable: 'unavailable', cancelled: 'cancelled' }
    const checkTone = { ok: 'ok', error: 'error', unavailable: 'error' }

    function sortResultRows(rows) {
      return rows.sort((left, right) => {
        const a = left.sortOrder
        const b = right.sortOrder
        if (a.active !== b.active) return a.active ? -1 : 1
        if (a.active) {
          const aHasResult = a.currentAt > 0
          const bHasResult = b.currentAt > 0
          if (aHasResult !== bHasResult) return aHasResult ? -1 : 1
          if (a.currentAt !== b.currentAt) return b.currentAt - a.currentAt
          if (aHasResult && a.resultOrder !== b.resultOrder) return b.resultOrder - a.resultOrder
          return a.activeOrder - b.activeOrder
        }
        if (a.latestAt !== b.latestAt) return b.latestAt - a.latestAt
        if (a.resultOrder !== b.resultOrder) return b.resultOrder - a.resultOrder
        return a.activeOrder - b.activeOrder
      })
    }

    function readSelection() {
      try {
        const saved = JSON.parse(window.localStorage.getItem(STORE_KEY))
        if (Array.isArray(saved)) {
          return new Set(saved.flatMap(entry => {
            if (Array.isArray(entry) && entry.length === 2 && entry.every(id => typeof id === 'string')) return [keyOf(...entry)]
            // Older drafts stored provider/model strings; the model ID can contain slashes.
            const split = typeof entry === 'string' ? entry.indexOf('/') : -1
            return split > 0 ? [keyOf(entry.slice(0, split), entry.slice(split + 1))] : []
          }))
        }
      } catch { /* Storage is optional. */ }
      return new Set()
    }

    function readChecks() {
      try {
        const saved = JSON.parse(window.localStorage.getItem(CHECK_STORE_KEY))
        if (Array.isArray(saved) && saved.every(key => CHECKS.includes(key))) return CHECKS.filter(key => saved.includes(key))
      } catch { /* Storage is optional. */ }
      return [...DEFAULT_CHECKS]
    }

    function errorText(t, code) {
      const normalized = typeof code === 'string' ? code.toLowerCase() : ''
      if (Object.hasOwn(ERROR_LABEL, normalized)) return t(ERROR_LABEL[normalized])
      return /^[a-z0-9_:-]{1,64}$/i.test(normalized) ? t('eUnknownCode', { code }) : t('eUnknown')
    }

    async function api(path, { body, signal } = {}) {
      const deadline = AbortSignal.timeout(20_000)
      const requestSignal = signal ? AbortSignal.any([signal, deadline]) : deadline
      let response
      try {
        response = await fetch(`${API}${path}`, {
          mode: 'same-origin', credentials: 'same-origin', cache: 'no-store', signal: requestSignal,
          ...(body === undefined ? {} : {
            method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
          }),
        })
      } catch (error) {
        if (signal?.aborted) throw error
        throw new Error(deadline.aborted ? 'timeout' : 'offline')
      }
      if (response.status === 401 || response.status === 403) throw new Error(`http_${response.status}`)
      const data = await response.json().catch(error => {
        if (signal?.aborted) throw error
        if (deadline.aborted) throw new Error('timeout')
        return null
      })
      if (!response.ok) throw new Error(typeof data?.error === 'string' ? data.error : `http_${response.status}`)
      if (path !== 'cancel' && (!data || typeof data !== 'object')) throw new Error('invalid_response')
      return data
    }

    const isSchedule = value => typeof value?.enabled === 'boolean' && Number.isInteger(value.intervalMinutes)
      && (value.scope === 'all' || value.scope === 'selected') && Array.isArray(value.targets) && Array.isArray(value.checks)

    function useCatalog() {
      const [catalog, setCatalog] = useState(null)
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState(null)
      const current = useRef(null)
      const load = useCallback(async (refresh = false) => {
        current.current?.abort()
        const request = new AbortController()
        current.current = request
        setLoading(true)
        try {
          const data = await api(refresh ? 'catalog?refresh=1' : 'catalog', { signal: request.signal })
          if (!Array.isArray(data.providers) || !data.providers.every(provider => Array.isArray(provider?.models))) {
            throw new Error('invalid_response')
          }
          if (!request.signal.aborted) { setCatalog(data); setError(null) }
        } catch (cause) {
          if (!request.signal.aborted) setError(cause.message)
        } finally {
          if (current.current === request) { current.current = null; setLoading(false) }
        }
      }, [])
      useEffect(() => {
        void load()
        return () => { current.current?.abort(); current.current = null }
      }, [load])
      return { catalog, loading, error, load }
    }

    function useProbeState() {
      const [snapshot, setSnapshot] = useState(null)
      const [error, setError] = useState(null)
      const reload = useRef(null)
      useEffect(() => {
        let alive = true
        let timer
        let request
        async function poll() {
          if (!alive) return
          clearTimeout(timer)
          request?.abort()
          const controller = new AbortController()
          request = controller
          let delay = 5000
          try {
            const data = await api('state', { signal: controller.signal })
            if (!Array.isArray(data.results) || !isSchedule(data.schedule)
              || (data.active !== null && !Array.isArray(data.active?.items))) throw new Error('invalid_response')
            if (!controller.signal.aborted) {
              setSnapshot(data)
              setError(null)
              if (data.active) delay = 1200
            }
          } catch (cause) {
            if (!controller.signal.aborted) setError(cause.message)
          } finally {
            if (alive && !controller.signal.aborted) timer = setTimeout(poll, delay)
          }
        }
        reload.current = poll
        void poll()
        return () => {
          alive = false
          clearTimeout(timer)
          request?.abort()
          reload.current = null
        }
      }, [])
      const refresh = useCallback(() => reload.current?.(), [])
      return { snapshot, error, refresh, setSnapshot }
    }

    function Button({ children, primary, ...props }) {
      return h('button', { type: 'button', className: primary ? 'ch-btn ch-primary' : 'ch-btn', ...props }, children)
    }
    function Pill({ tone, children }) {
      return h('span', { className: tone ? `ch-pill ch-tone-${tone}` : 'ch-pill' }, children)
    }
    function Notice({ text, error = false }) {
      return text ? h('p', { className: error ? 'ch-warning' : 'ch-muted', role: error ? 'alert' : 'status' }, text) : null
    }
    function ActionNotice({ t, action, notice }) {
      if (notice?.action !== action) return null
      const text = notice.code ? t('problem', { prefix: t(`${action}Error`), message: errorText(t, notice.code) }) : t(notice.key, notice.params)
      return h(Notice, { text, error: Boolean(notice.code) })
    }

    function CheckPicker({ t, checks, onChange }) {
      return h('fieldset', null, h('legend', null, t('probes')),
        h('div', { className: 'ch-checks' }, CHECKS.map(key => h('label', { className: 'ch-check', key },
          h('input', {
            type: 'checkbox', checked: checks.includes(key),
            onChange: event => onChange(CHECKS.filter(check => check === key ? event.target.checked : checks.includes(check))),
          }), h('span', null, t(key)),
        ))),
      )
    }

    function TargetPicker({ t, groups, allKeys, selected, onChange }) {
      const id = useId()
      const [collapsed, setCollapsed] = useState(() => new Set())
      const [searchCollapsed, setSearchCollapsed] = useState(() => new Set())
      const [query, setQuery] = useState('')
      const search = query.trim().toLowerCase()
      const matches = value => value.toLowerCase().includes(search)
      const visible = search ? groups.flatMap(group => {
        if (matches(group.name) || matches(group.id)) return [group]
        const models = group.models.filter(model => matches(model.name) || matches(model.id))
        return models.length ? [{ ...group, models, keys: models.map(model => model.key) }] : []
      }) : groups
      const visibleKeys = search ? visible.flatMap(group => group.keys) : allKeys
      const visibleSelected = visibleKeys.filter(key => selected.has(key)).length
      const count = allKeys.filter(key => selected.has(key)).length
      function updateGroup(keys, add) {
        const next = new Set(selected)
        for (const key of keys) {
          if (add) next.add(key)
          else next.delete(key)
        }
        onChange(next)
      }
      return h('div', { className: 'ch-stack' },
        groups.length > 0 && h('input', {
          className: 'ch-input', type: 'search', value: query, placeholder: t('modelSearch'), 'aria-label': t('modelSearch'),
          onChange: event => { setQuery(event.target.value); setSearchCollapsed(new Set()) },
        }),
        h('div', { className: 'ch-row ch-between' },
          h('div', { className: 'ch-actions' },
            h(Button, { disabled: visibleSelected === visibleKeys.length, onClick: () => updateGroup(visibleKeys, true) }, t(search ? 'selectMatched' : 'selectAll')),
            h(Button, { disabled: search ? visibleSelected === 0 : selected.size === 0,
              onClick: () => search ? updateGroup(visibleKeys, false) : onChange(new Set()),
            }, t(search ? 'clearMatched' : 'clearAll')),
          ), h('span', { className: 'ch-muted' }, t('selected', { count })),
        ),
        search && visible.length === 0 && h('p', { className: 'ch-muted', role: 'status' }, t('noModelsMatched')),
        visible.length > 0 && h('div', { className: 'ch-provider-list', role: 'group', 'aria-label': t('targets') }, visible.map((group, index) => {
          const expanded = !(search ? searchCollapsed : collapsed).has(group.id)
          const groupSelected = group.keys.filter(key => selected.has(key)).length
          const checked = group.keys.length > 0 && groupSelected === group.keys.length
          const contentId = `${id}-${index}`
          return h('div', { className: 'ch-provider', key: group.id },
            h('div', { className: 'ch-provider-head' },
              h('input', {
                type: 'checkbox', checked, disabled: group.keys.length === 0,
                'aria-label': t(search ? 'selectProviderMatches' : 'selectProvider', { name: group.name }),
                ref: node => { if (node) node.indeterminate = groupSelected > 0 && !checked },
                onChange: () => updateGroup(group.keys, !checked),
              }),
              h('button', {
                type: 'button', className: 'ch-provider-toggle', 'aria-expanded': expanded, 'aria-controls': contentId,
                onClick: () => (search ? setSearchCollapsed : setCollapsed)(previous => {
                  const next = new Set(previous)
                  if (next.has(group.id)) next.delete(group.id)
                  else next.add(group.id)
                  return next
                }),
              }, h('strong', { title: group.id }, group.name), h('span', { className: 'ch-muted' }, t('models', { count: group.models.length }))),
            ),
            group.error ? h('p', { className: 'ch-model-list ch-warning' }, errorText(t, group.error)) : null,
            h('div', { className: 'ch-model-list', id: contentId, hidden: !expanded }, expanded && (
              group.models.length === 0 && !group.error ? h('p', { className: 'ch-muted' }, t('emptyProvider')) :
                group.models.map(({ id, name, key }) => h('label', { className: 'ch-check', key, title: id },
                  h('input', { type: 'checkbox', checked: selected.has(key), onChange: event => updateGroup([key], event.target.checked) }),
                  h('span', null, name),
                ))
            )),
          )
        })),
      )
    }

    function estimate(targetCount, checks, fingerprintRequests) {
      const streaming = CHECKS.slice(0, 3).some(check => checks.includes(check))
      return targetCount * (Number(streaming) + (checks.includes('fingerprint') ? fingerprintRequests : 0) + Number(checks.includes('pelican')))
    }

    function Time({ value, formatter }) {
      if (!Number.isFinite(value)) return null
      const date = new Date(value)
      if (!Number.isFinite(date.getTime())) return null
      return h('time', { dateTime: date.toISOString() }, formatter.format(date))
    }

    function SchedulePanel({ t, catalog, groups, allKeys, allKeySet, manualTargets, saved, draft, setDraft, pending, online, save, limits, fingerprintRequests, dateFormat, notice }) {
      const radioName = useId()
      if (saved === null) return null
      const settings = draft ?? saved
      const selected = keysOf(settings.targets)
      const available = [...selected].filter(key => allKeySet.has(key))
      const stale = selected.size - available.length
      const count = settings.scope === 'all' ? allKeys.length : selected.size
      const intervalMinutes = Number(settings.intervalMinutes)
      const { minIntervalMinutes: min, maxIntervalMinutes: max, maxTargets } = limits
      const intervalValid = Number.isInteger(intervalMinutes) && intervalMinutes >= min && intervalMinutes <= max
      let issue = !intervalValid ? t('eInterval') : null
      if (!issue && count > maxTargets && (settings.enabled || settings.scope === 'selected')) issue = t('overLimit', { limit: maxTargets })
      if (!issue && settings.enabled) {
        if (!settings.checks.length) issue = t('chooseChecks')
        else if (settings.scope === 'selected' && !selected.size) issue = t('chooseTargets')
        else if (catalog && settings.scope === 'selected' && stale > 0) issue = t('staleTargets', { count: stale })
        else if (catalog && settings.scope === 'all' && !count) issue = t('emptyCatalog')
      }
      const edit = patch => setDraft(previous => ({ ...(previous ?? saved), ...patch }))
      function submit(event) {
        event.preventDefault()
        if (issue || pending || !online || draft === null) return
        save({
          enabled: settings.enabled, intervalMinutes, scope: settings.scope,
          targets: settings.scope === 'selected' ? settings.targets : [], checks: settings.checks,
        })
      }
      // Turning the schedule off must never depend on the draft passing validation:
      // an empty check list or an empty target set is exactly what the user clears first.
      function disable() {
        if (pending || !online) return
        save({
          enabled: false, intervalMinutes: saved.intervalMinutes, scope: saved.scope,
          targets: saved.scope === 'selected' ? saved.targets : [], checks: saved.checks,
        })
      }
      return h('details', { className: 'ch-details' },
        h('summary', { className: 'ch-summary' }, t('schedule'),
          h(Pill, { tone: saved.enabled ? 'ok' : undefined }, t(saved.enabled ? 'scheduleOn' : 'scheduleOff')),
          draft !== null && h(Pill, { tone: 'brand' }, t('unsaved')),
        ),
        saved.enabled && h('p', { className: 'ch-next ch-muted' }, `${t('nextRun')}: `,
          saved.nextAt == null ? t('noNextRun') : h(Time, { value: saved.nextAt, formatter: dateFormat }),
        ),
        h('form', { onSubmit: submit }, h('fieldset', { disabled: pending === 'schedule', className: 'ch-settings' },
          h('label', { className: 'ch-check' },
            h('input', { type: 'checkbox', checked: settings.enabled, onChange: e => edit({ enabled: e.target.checked }) }), t('enable'),
          ),
          h('label', null, t('interval'),
            h('input', {
              className: 'ch-input', type: 'number', min, max, step: 1, required: true, value: settings.intervalMinutes,
              onChange: e => edit({ intervalMinutes: e.target.value }),
            }), h('span', { className: 'ch-muted' }, t('intervalRange', { min, max })),
          ),
          h('fieldset', null, h('legend', null, t('scope')),
            ['all', 'selected'].map(scope => h('label', { className: 'ch-check', key: scope },
              h('input', {
                type: 'radio', name: radioName, value: scope, checked: settings.scope === scope, onChange: () => edit({ scope }),
              }), t(scope === 'all' ? 'scopeAll' : 'scopeSelected'),
            )),
            h(Button, {
              disabled: manualTargets.length === 0,
              onClick: () => edit({ scope: 'selected', targets: manualTargets.slice() }),
            }, t('copyManual')),
          ),
          settings.scope === 'selected' && h(TargetPicker, {
            t, groups, allKeys, selected, onChange: keys => edit({ targets: targetsOf(keys) }),
          }),
          settings.scope === 'selected' && catalog && stale > 0 && h(Button, {
            onClick: () => edit({ targets: targetsOf(available) }),
          }, t('removeStale')),
          h(CheckPicker, { t, checks: settings.checks, onChange: checks => edit({ checks }) }),
          h('p', { className: 'ch-muted' }, catalog ? t('estimateRound', { count: estimate(count, settings.checks, fingerprintRequests) }) : t('estimateUnknown')),
          issue && h('p', { className: 'ch-warning' }, issue),
          h('div', { className: 'ch-actions' },
            h(Button, { type: 'submit', primary: true, disabled: !online || Boolean(pending || issue) || draft === null }, t(pending === 'schedule' ? 'saving' : 'save')),
            saved.enabled && h(Button, { disabled: !online || Boolean(pending), onClick: disable }, t('disable')),
          ),
          h(ActionNotice, { t, action: 'schedule', notice }),
        )),
      )
    }

    function Metric({ t, kind, result, pendingLabel, dateFormat, formatNumber, onPreview, onToggleCompare, compared, compareFull }) {
      const legacyPelican = kind === 'pelican' && result?.status === 'ok' && result.animated !== true
      const duration = ms => ms < 1000 ? t('milliseconds', { value: formatNumber(Math.round(ms)) }) : t('seconds', { value: formatNumber(ms / 1000) })
      const measure = (label, ms) => Number.isFinite(ms) && ms >= 0
        ? h('div', null, `${t(label)}: ${duration(ms)}`) : null
      const content = () => {
        switch (kind) {
          case 'liveness': return measure('elapsed', result.durationMs)
          case 'ttft': return h(React.Fragment, null, measure('firstToken', result.firstTokenMs), measure('firstText', result.firstTextMs))
          case 'speed': return h(React.Fragment, null,
            Number.isFinite(result.tokensPerSecond) && h('div', null, t('perSecond', { value: formatNumber(result.tokensPerSecond) })),
            Number.isFinite(result.outputTokens) && h('div', null, t('outputTokens', { count: formatNumber(result.outputTokens) })),
            measure('elapsed', result.elapsedMs),
          )
          case 'fingerprint': return h(React.Fragment, null,
            result.matches?.length > 0 ? h('ul', null, result.matches.map(({ model, score }, index) => h('li', { key: `${model}-${index}` },
              h('strong', null, model), ' ', Number.isFinite(score) && t('similarity', { score: formatNumber(score) }),
            ))) : result.status === 'ok' && h('div', null, t('noMatches')),
            (Number.isFinite(result.sampleCount) || Number.isFinite(result.expectedCount)) &&
              h('div', null, t('samples', { used: result.sampleCount ?? '—', total: result.expectedCount ?? '—' })),
            h('div', { className: 'ch-muted' }, t('fingerprintNote')),
          )
          case 'pelican': return h(React.Fragment, null,
            typeof result.artifactId === 'string' && result.artifactId.length > 0 && h('div', { className: 'ch-actions' },
              h(Button, { onClick: () => onPreview(result.artifactId) }, t(legacyPelican ? 'previewLegacy' : 'preview')),
              h(Button, { 'aria-pressed': compared, disabled: compareFull && !compared, onClick: () => onToggleCompare(result.artifactId) },
                t(compared ? 'compareRemove' : 'compareAdd')),
            ),
            result.artifactId && h('div', { className: 'ch-muted' }, t(legacyPelican ? 'legacyPelicanNote' : 'pelicanNote')),
          )
          default: return null
        }
      }
      return h('div', { className: 'ch-metric' }, h('dt', null, t(kind)), h('dd', null,
        pendingLabel && h('div', { className: 'ch-muted' }, t(pendingLabel)),
        result ? h(React.Fragment, null,
          pendingLabel && h('div', { className: 'ch-muted' }, t('previousResult')),
          h(Pill, { tone: pendingLabel || legacyPelican ? undefined : checkTone[result.status] },
             t(legacyPelican ? 'legacyPelican' : kind === 'pelican' && result.status === 'ok' ? 'generated' : checkStatus[result.status] ?? 'unavailable')),
          result.code && h('div', { className: 'ch-muted' }, errorText(t, result.code)), content(),
          h('div', { className: 'ch-muted' }, h(Time, { value: result.at, formatter: dateFormat })),
        ) : !pendingLabel && h('span', { className: 'ch-muted' }, t('untested')),
      ))
    }

    function RunSummary({ t, active, lastRun, dateFormat, pending, cancel }) {
      if (active) {
        const stopping = active.status === 'cancelling'
        return h('div', { className: 'ch-panel' },
          h('div', { className: 'ch-row ch-between' },
            h('div', { className: 'ch-row', role: 'status' },
              h(Pill, { tone: 'brand' }, t(stopping ? 'cancelling' : 'running')),
              h('span', null, t(sourceLabel(active.source))), h('strong', null, t('progressCount', { done: active.done, total: active.total })),
            ),
            h(Button, { disabled: stopping || pending === 'cancel', onClick: () => cancel({ id: active.id }) },
              t(stopping ? 'cancelling' : pending === 'cancel' ? 'stopping' : 'stop')),
          ),
          h('progress', { className: 'ch-progress', max: active.total || 1, value: active.done, 'aria-label': t('progress') }),
          h('div', { className: 'ch-run-time ch-muted' },
            h('span', null, `${t('startedAt')}: `, h(Time, { value: active.startedAt, formatter: dateFormat })),
            h('span', null, active.checks.filter(check => CHECKS.includes(check)).map(check => t(check)).join(' / ')),
          ),
        )
      }
      if (!lastRun) return null
      const status = lastRun.status === 'error' ? 'failed' : lastRun.status
      return h('div', { className: 'ch-panel' },
        h('div', { className: 'ch-row' }, h('strong', null, t('lastRun')),
          h(Pill, { tone: status === 'failed' ? 'error' : undefined }, t(status)),
          h('span', null, t(sourceLabel(lastRun.source))), h('span', null, t('progressCount', { done: lastRun.done, total: lastRun.total })),
        ),
        h('div', { className: 'ch-run-time ch-muted' },
          h('span', null, `${t('startedAt')}: `, h(Time, { value: lastRun.startedAt, formatter: dateFormat })),
          h('span', null, `${t('endedAt')}: `, h(Time, { value: lastRun.endedAt, formatter: dateFormat })),
        ),
        lastRun.code && h('p', { className: 'ch-muted' }, errorText(t, lastRun.code)),
      )
    }

    function Results({ t, state, nameByKey, providerNames, dateFormat, formatNumber, onPreview, compare, toggleCompare, clearCompare, showComparison }) {
      const [query, setQuery] = useState('')
      const [issuesOnly, setIssuesOnly] = useState(false)
      const snapshot = state.snapshot
      const active = snapshot?.active
      const rows = useMemo(() => {
        const results = snapshot?.results ?? []
        const latest = new Map(results.map(result => [keyOf(result.provider, result.model), result]))
        const resultOrder = new Map(results.map((result, index) => [keyOf(result.provider, result.model), index]))
        const checkTime = checks => Object.values(checks ?? {}).reduce((time, check) => (
          Number.isFinite(check?.at) ? Math.max(time, check.at) : time
        ), 0)
        const rows = new Map()
        for (const [activeOrder, item] of (active?.items ?? []).entries()) {
          const key = keyOf(item.provider, item.model)
          const checks = latest.get(key)?.checks ?? {}
          const currentAt = Object.values(checks).reduce((time, check) => (
            check?.runId === active.id && Number.isFinite(check.at) ? Math.max(time, check.at) : time
          ), 0)
          rows.set(key, {
            ...item, checks,
            sortOrder: { active: true, currentAt, latestAt: checkTime(checks), resultOrder: resultOrder.get(key) ?? -1, activeOrder },
          })
          latest.delete(key)
        }
        for (const [key, result] of latest) rows.set(key, {
          ...result, sortOrder: { active: false, currentAt: 0, latestAt: checkTime(result.checks), resultOrder: resultOrder.get(key) ?? -1, activeOrder: 0 },
        })
        return sortResultRows(Array.from(rows, ([key, row]) => ({ ...row, key }))).map(({ sortOrder, ...row }) => ({
          ...row, modelName: nameByKey.get(row.key) ?? row.model,
          providerName: providerNames.get(row.provider) ?? row.provider,
        }))
      }, [snapshot, active, nameByKey, providerNames])
      const search = query.trim().toLowerCase()
      const isPrevious = (row, check) => Boolean(row.status && active?.checks.includes(check) && row.checks[check]?.runId !== active.id)
      const visible = rows.filter(row => (
        !issuesOnly || CHECKS.some(check => !isPrevious(row, check) && ['error', 'unavailable'].includes(row.checks[check]?.status))
      ) && (!search || [row.modelName, row.providerName, row.model, row.provider].some(text => text.toLowerCase().includes(search))))
      return h('section', { className: 'ch-right ch-stack', 'aria-label': t('results'), 'aria-busy': snapshot === null && state.error === null },
        h('div', null, h('h2', null, t('results')),
          rows.length > 0 && h('p', { className: 'ch-muted' }, t('latestResultsNote')),
        ),
        state.error && h('div', { className: 'ch-panel' },
          h(Notice, { error: true, text: t('problem', { prefix: t('stateError'), message: errorText(t, state.error) }) }),
          snapshot && h('p', { className: 'ch-muted' }, t('stateStale')),
          h('div', null, h(Button, { onClick: () => void state.refresh() }, t('retry'))),
        ),
        !active && h(RunSummary, { t, lastRun: snapshot?.lastRun, dateFormat }),
        compare.length > 0 && h('div', { className: 'ch-panel' },
          h('div', { className: 'ch-row ch-between' },
            h('span', { role: 'status' }, t('compareCount', { count: compare.length })),
            h('div', { className: 'ch-actions' },
              h(Button, { primary: true, disabled: compare.length < 2, onClick: showComparison }, t('compareView')),
              h(Button, { onClick: clearCompare }, t('compareClear')),
            ),
          ),
          compare.map(item => h('div', { key: item.artifactId, className: 'ch-row ch-between' },
            h('div', null, h('div', null, item.provider + ' / ' + item.model),
               h('div', { className: 'ch-muted' }, h(Time, { value: item.at, formatter: dateFormat }),
                 !item.animated && ` · ${t('legacyPelican')}`)),
            h(Button, { onClick: () => toggleCompare(item), 'aria-label': t('compareRemove') + ' · ' + item.model }, t('compareRemove')),
          )),
        ),
        (rows.length > 0 || query || issuesOnly) && h('div', { className: 'ch-filter' },
          h('input', {
            className: 'ch-input', type: 'search', value: query, placeholder: t('search'), 'aria-label': t('search'),
            onChange: e => setQuery(e.target.value),
          }),
          h('div', { className: 'ch-actions', role: 'group', 'aria-label': t('results') },
            h(Button, { 'aria-pressed': !issuesOnly, onClick: () => setIssuesOnly(false) }, t('allResults')),
            h(Button, { 'aria-pressed': issuesOnly, onClick: () => setIssuesOnly(true) }, t('issueResults')),
          ),
        ),
        snapshot === null ? !state.error && h('p', { className: 'ch-empty', role: 'status' }, t('loadingResults')) :
          visible.length === 0 ? h('p', { className: 'ch-empty', role: 'status' }, t(search || issuesOnly ? 'noFiltered' : active ? 'waitingResults' : 'emptyResults')) :
            h('div', { className: 'ch-list' }, visible.map(row => {
              const shown = CHECKS.filter(check => row.checks[check] || (row.status && active?.checks.includes(check)))
              return h('article', { className: 'ch-panel', key: row.key },
                h('div', { className: 'ch-row ch-between' },
                  h('div', null, h('h3', { title: row.model }, row.modelName), h('p', { className: 'ch-muted', title: row.provider }, row.providerName)),
                  row.status && h(Pill, { tone: row.status === 'running' ? 'brand' : undefined }, t(row.status)),
                ),
                h('dl', { className: 'ch-metrics' }, shown.map(kind => h(Metric, {
                  t, key: kind, kind, result: row.checks[kind], dateFormat, formatNumber,
                  pendingLabel: isPrevious(row, kind) ? row.status === 'cancelled' ? 'cancelled' : 'pendingCheck' : null,
                  onPreview: artifactId => onPreview({ artifactId, model: row.modelName, provider: row.providerName, at: row.checks[kind]?.at, animated: row.checks[kind]?.animated === true }),
                  onToggleCompare: artifactId => toggleCompare({ artifactId, model: row.modelName, provider: row.providerName, at: row.checks[kind]?.at, animated: row.checks[kind]?.animated === true }),
                  compared: compare.some(item => item.artifactId === row.checks[kind]?.artifactId), compareFull: compare.length >= 2,
                }))),
              )
            })),
      )
    }

    function PreviewImage({ t, preview, dateFormat }) {
      const [url, setUrl] = useState(null)
      const [error, setError] = useState(null)
      const { artifactId } = preview
      useEffect(() => {
        const request = new AbortController()
        let objectUrl
        async function load() {
          try {
            const data = await api(`artifact?id=${encodeURIComponent(artifactId)}`, { signal: request.signal })
            if (request.signal.aborted) return
            if (typeof data.svg !== 'string' || !data.svg.trim()) throw new Error('invalid_svg')
            // Load artwork only in the browser's image context, never as a document.
            objectUrl = URL.createObjectURL(new Blob([data.svg], { type: 'image/svg+xml' }))
            setUrl(objectUrl)
          } catch (cause) {
            if (!request.signal.aborted) setError(cause.message)
          }
        }
        void load()
        return () => { request.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
      }, [artifactId])
      return h('section', { className: 'ch-panel' },
        h('div', null, h('h3', null, preview.model), h('p', { className: 'ch-muted' }, preview.provider),
           h('p', { className: 'ch-muted' }, h(Time, { value: preview.at, formatter: dateFormat }),
             !preview.animated && ` · ${t('legacyPelican')}`)),
        error ? h(Notice, { error: true, text: errorText(t, error) }) : url ? h('img', {
          src: url, alt: t(preview.animated ? 'previewImage' : 'previewLegacyImage') + ' · ' + preview.model, draggable: false,
          onContextMenu: event => event.preventDefault(), onError: () => setError('invalid_svg'),
        }) : h('p', { className: 'ch-empty', role: 'status' }, t('previewLoading')),
      )
    }

    function PreviewDialog({ t, previews, dateFormat, onClose }) {
      const dialog = useRef(null)
      const titleId = useId()
      const comparing = previews.length > 1
      useEffect(() => {
        const element = dialog.current
        element.showModal()
        return () => { if (element.open) element.close() }
      }, [])
      function close() {
        if (dialog.current?.open) dialog.current.close()
        onClose()
      }
      return h('dialog', {
        ref: dialog, className: comparing ? 'ch-preview ch-comparison' : 'ch-preview', 'aria-labelledby': titleId,
        onCancel: event => { event.preventDefault(); close() },
      },
        h('div', { className: 'ch-row ch-between' },
          h('h2', { id: titleId }, t(comparing ? 'compareTitle' : 'previewTitle')),
          h(Button, { onClick: close, autoFocus: true }, t('close')),
        ),
        h('p', { className: 'ch-muted' }, t('pelicanNote')),
        h('div', { className: 'ch-preview-grid' }, previews.map(item => h(PreviewImage, { key: item.artifactId, t, preview: item, dateFormat }))),
      )
    }

    function ChannelHealthPage({ t }) {
      const catalogState = useCatalog()
      const state = useProbeState()
      const [manualKeys, setManualKeys] = useState(readSelection)
      const [manualChecks, setManualChecks] = useState(readChecks)
      const [scheduleDraft, setScheduleDraft] = useState(null)
      const [pending, setPending] = useState(() => new Set())
      const [notices, setNotices] = useState({})
      const [preview, setPreview] = useState(null)
      const [compare, setCompare] = useState([])
      const mutations = useRef(new Map())
      const catalog = catalogState.catalog
      const snapshot = state.snapshot
      const active = snapshot?.active
      const online = snapshot !== null && state.error === null
      const limits = { minIntervalMinutes: 15, maxIntervalMinutes: 10080, maxTargets: Infinity, ...catalog?.limits }
      const fingerprintRequests = catalog?.fingerprintRequests ?? 3
      const locale = t('dateLocale') === 'zh-CN' ? 'zh-CN' : 'en'
      const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'medium' }), [locale])
      const formatNumber = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format, [locale])
      const { groups, allKeys, allKeySet, nameByKey, providerNames } = useMemo(() => {
        const nameByKey = new Map()
        const providerNames = new Map()
        const groups = (catalog?.providers ?? []).map(provider => {
          const name = provider.name || provider.id
          providerNames.set(provider.id, name)
          const models = provider.models.map(model => {
            const key = keyOf(provider.id, model.id)
            const name = model.name || model.id
            nameByKey.set(key, name)
            return { key, id: model.id, name }
          })
          return { ...provider, name, models, keys: models.map(model => model.key) }
        })
        const allKeys = [...nameByKey.keys()]
        return { groups, allKeys, allKeySet: new Set(allKeys), nameByKey, providerNames }
      }, [catalog])
      const manualTargets = targetsOf(allKeys.filter(key => manualKeys.has(key)))
      const missingManual = catalog ? manualKeys.size - manualTargets.length : 0
      const manualIssue = missingManual > 0 ? t('staleManual', { count: missingManual }) : manualTargets.length > limits.maxTargets ? t('overLimit', { limit: limits.maxTargets }) :
        !manualChecks.length ? t('chooseChecks') : catalog && !manualTargets.length ? t('chooseTargets') : null
      const canScan = online && catalog && !catalogState.loading && !catalogState.error && !active && !pending.has('scan') && !manualIssue

      useEffect(() => {
        try { window.localStorage.setItem(STORE_KEY, JSON.stringify([...manualKeys].map(key => JSON.parse(key)))) } catch { /* optional */ }
      }, [manualKeys])
      useEffect(() => {
        try { window.localStorage.setItem(CHECK_STORE_KEY, JSON.stringify(manualChecks)) } catch { /* optional */ }
      }, [manualChecks])
      useEffect(() => {
        if (!snapshot) return
        const available = new Set((snapshot.results ?? []).map(row => row.checks.pelican?.artifactId))
        setCompare(previous => {
          const current = previous.filter(item => available.has(item.artifactId))
          return current.length === previous.length ? previous : current
        })
      }, [snapshot])
      useEffect(() => () => {
        for (const controller of mutations.current.values()) controller.abort()
        mutations.current.clear()
      }, [])
      const markNotice = (action, notice) => setNotices(previous => ({ ...previous, [action]: notice }))

      async function act(action, body) {
        if (mutations.current.has(action)) return
        const request = new AbortController()
        mutations.current.set(action, request)
        setPending(previous => new Set(previous).add(action))
        markNotice(action, null)
        try {
          const data = await api(action, { body, signal: request.signal })
          if (request.signal.aborted) return
          if (action === 'schedule') {
            if (!isSchedule(data)) throw new Error('invalid_response')
            state.setSnapshot(previous => previous === null ? previous : { ...previous, schedule: data })
            setScheduleDraft(null)
            markNotice(action, { action, key: 'scheduleSaved' })
          } else if (action === 'scan') {
            if (typeof data.id !== 'string' || !Number.isInteger(data.total)) throw new Error('invalid_response')
            markNotice(action, { action, key: 'scanAccepted', params: { total: data.total } })
          } else {
            markNotice(action, { action, key: 'cancelAccepted' })
          }
          void state.refresh()
        } catch (cause) {
          if (!request.signal.aborted) {
            markNotice(action, { action, code: cause.message })
            void state.refresh()
          }
        } finally {
          if (mutations.current.get(action) === request) {
            mutations.current.delete(action)
            setPending(previous => new Set([...previous].filter(key => key !== action)))
          }
        }
      }
      const status = state.error ? 'offline' : !snapshot ? 'connecting' : active?.status ?? 'idle'

      return h('div', { className: 'ch-root' },
        h('style', null, CSS),
        h('header', { className: 'ch-head ch-between' },
          h('div', null, h('h1', null, t('title')), h('p', { className: 'ch-muted' }, t('subtitle'))),
          h(Pill, { tone: state.error ? 'error' : active ? 'brand' : undefined }, t(status)),
        ),
        (active || notices.cancel) && h('div', { className: 'ch-active-strip' },
          active && h(RunSummary, { t, active, pending: pending.has('cancel') ? 'cancel' : null, dateFormat, cancel: body => void act('cancel', body) }),
          h(ActionNotice, { t, action: 'cancel', notice: notices.cancel }),
        ),
        h('div', { className: 'ch-body' },
          h('aside', { className: 'ch-left ch-stack', 'aria-label': t('manual') },
            h('section', { className: 'ch-panel', 'aria-label': t('manual') },
              h('div', { className: 'ch-row ch-between' }, h('h2', null, t('manual')),
                h(Button, { disabled: catalogState.loading, onClick: () => void catalogState.load(true) }, t(catalogState.loading ? 'refreshing' : 'refresh')),
              ),
              h('div', { className: 'ch-stack', 'aria-busy': catalogState.loading },
                h('h3', null, t('targets')),
                catalogState.loading && !catalog && h(Notice, { text: t('catalogLoading') }),
                catalogState.error && h(Notice, { error: true, text: t('problem', { prefix: t('catalogError'), message: errorText(t, catalogState.error) }) }),
                catalog && (groups.length === 0 ? h('p', { className: 'ch-muted' }, t('emptyCatalog')) :
                  h(TargetPicker, { t, groups, allKeys, selected: manualKeys, onChange: setManualKeys })),
              ),
              h(CheckPicker, { t, checks: manualChecks, onChange: setManualChecks }),
              h('p', { className: 'ch-muted' }, t('probeCost', { count: fingerprintRequests })),
              h('p', null, catalog ? t('estimate', { count: estimate(manualTargets.length, manualChecks, fingerprintRequests) }) : t('estimateUnknown')),
              manualIssue && h('p', { className: 'ch-muted' }, manualIssue),
              missingManual > 0 && h(Button, { onClick: () => setManualKeys(keysOf(manualTargets)) }, t('removeStale')),
              h(Button, {
                primary: true, disabled: !canScan,
                onClick: () => void act('scan', { targets: manualTargets, checks: manualChecks }),
              }, t(pending.has('scan') ? 'starting' : 'start')),
              h(ActionNotice, { t, action: 'scan', notice: notices.scan }),
            ),
            h(SchedulePanel, {
              t, catalog, groups, allKeys, allKeySet, manualTargets, saved: snapshot?.schedule ?? null,
              draft: scheduleDraft, setDraft: setScheduleDraft, pending: pending.has('schedule') ? 'schedule' : null, online, limits, fingerprintRequests, dateFormat, notice: notices.schedule,
              save: body => void act('schedule', body),
            }),
          ),
          h(Results, {
            t, state, nameByKey, providerNames, dateFormat, formatNumber,
            onPreview: item => setPreview([item]),
            compare, clearCompare: () => setCompare([]), showComparison: () => setPreview(compare),
            toggleCompare: item => setCompare(previous => previous.some(value => value.artifactId === item.artifactId)
              ? previous.filter(value => value.artifactId !== item.artifactId)
              : previous.length < 2 ? [...previous, item] : previous),
          }),
        ),
        preview && h(PreviewDialog, { key: preview.map(item => item.artifactId).join(':'), t, previews: preview, dateFormat, onClose: () => setPreview(null) }),
      )
    }

    function ChannelHealthIcon() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor',
        strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      }, h('path', { d: 'M3 12h3.2l2.1-5.4 3.2 10.8 2.4-6.6 1.6 3.2H21' }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'channel-health: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: 'channel-health', locale: NS,
        }, ChannelHealthPage)), 'channel-health: page')
        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'channel-health', order: 30, locale: NS, label: () => t('panel'),
        }, ChannelHealthIcon)), 'channel-health: sidebar entry')
      },
    }
  },
})
