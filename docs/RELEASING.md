# 发布与 dsh-market 收录

这里区分三个动作：**公开源码仓库**、**提交市场目录 PR**、**发布 npm 包**。前两个不要求 npm 已发布；市场 PR 合并也不等于 npm 发布成功。

## 当前状态

- 插件版本为 `0.3.0`；公开仓库为 [wkylnj/dsh-channel-health](https://github.com/wkylnj/dsh-channel-health)。
- 已发布到 npm，包名 `dsh-channel-health`；已被 dsh-market 收录，条目为 `data/plugins/wkylnj__dsh-channel-health.yml`。
- 项目采用 MIT 许可证：仓库包含完整的 `LICENSE`，`package.json` 声明 `"license": "MIT"`。
- `package.json` 已配置真实的 `repository`、`homepage`、`bugs`；`private: true` 已在首次发布时移除，此后每次 `npm publish` 都会真实发版。
- 旧的本地安装归档不是公开 Release；不要把本机路径写进市场条目。

## 1. 仓库发布准备

1. 仓库已创建为公开空仓库，首次推送后再添加 `dsh-plugin` topic 并核对 Issues 设置。
2. 仓库已包含维护者选定的 MIT `LICENSE` 与 SPDX `license` 字段；如更换许可证，需同时更新文本、字段和文档。
3. 确认 `.gitignore` 生效：不要上传 `node_modules/`、`.npmrc`、环境文件、测活数据或旧 `.tgz`。
4. 本地 Git 已初始化；推送前检查提交内容，仅包含项目源码、锁文件、文档、测试与维护配置。

repository 使用 `{ "type": "git", "url": "git+https://github.com/wkylnj/dsh-channel-health.git" }`；仓库主页和问题反馈链接已写入包元数据。

## 2. 验证并生成 Release 安装包

```sh
npm ci --ignore-scripts
npm test
npm run check
npm pack --dry-run
```

- 检查测试、CI、包内容和依赖许可；本地测试不会请求真实模型。
- 对宿主 API 或 UI 的改动，在实际 DSH 中验收。文件一致或 HTTP 200 不等于页面和动画已验收。
- 正式发版前更新版本、锁文件和更新记录；已公开的版本不要覆盖。
- 用 `npm pack` 生成对应版本的 `.tgz`，上传到 GitHub Release 的 **Assets**，不是仅上传源码压缩包。
- Release tag、文件名、包内版本应一致。若市场条目使用 `tarball`，填写公开 HTTPS `.tgz` 地址，不使用本机路径或 GitHub 源码归档 URL。

GitHub CI 只检查和验证打包，不创建 Release，也不自动发布 npm。

## 3. 提交 dsh-market 目录

市场使用 [awesome-dsh-plugin 目录](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)，不是向市场应用本身提交插件代码。提交前重新阅读上游 [贡献规范](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md)，以当前规则为准。

当前规则要点（以贡献规范原文为准）：

- 一个 PR 只新增一个条目文件，路径为 `data/plugins/<owner>__<repo>.yml`，文件名必须与 `url` 推出的 slug 一致。
- 必填 `url`、`name`、`category`、`description.en`；`description.zh` 可选。描述单行、只写功能，结尾用句号，不含营销词。
- YAML 内不要写注释，也不要手写 `npm:` 字段（映射由 registry 自动采集，写了会被校验拒绝）。
- 自动检查：`dsh.bundle` 声明、仓库创建满 1 天、条目数 ≤ 3、`awesome-lint` 与站点构建。
- 可选 `icon` 必须是 GitHub 托管的栅格图；`icon.svg` 只是包内图标，不能直接用作市场图标。
- 可选 `tarball` 必须是 GitHub Release 托管的 `.tgz`，建议钉住 tag。

本插件的条目内容（分类取 `model`）：

```yaml
url: https://github.com/wkylnj/dsh-channel-health
name: wkylnj/dsh-channel-health
category: model
description:
  en: Check DSH model channels for availability, first-token latency, output speed, lmfpd fingerprints and unscored animated pelican SVGs.
  zh: 检测 DSH 模型渠道的存活、首响应、输出速度、lmfpd 指纹和不评分的鹈鹕 SVG 动画。
```

提交前注意：

- 仓库创建于 2026-11-30 03:27 UTC，1 天门槛通过后才能提交（约 2026-12-01 03:27 UTC 之后）。
- 不修改目录仓库自动生成的 README；如需本地预览，可运行目录仓库的 `node scripts/generate-readme.mjs` 做与 CI 相同的条目校验。
- 如增加截图，应使用实际 DSH 面板截图，脱敏后提交到自己的仓库，按上游 `screenshots.json` 规则声明。不要把示意图或历史空白页冒充当前功能截图。

PR 说明应包含功能摘要、实际测试的 DSH 版本、安装方式和验证结果。审核及合并由目录维护者决定，不能保证收录时间。

## 4. 发布 npm

首次发布已完成，此后每次发布按以下顺序执行：

1. 确认包名 `dsh-channel-health` 仍归本账号所有，账号有发布权限；不要把 token 写进仓库。
2. 确认 package.json 的 version、repository、homepage、bugs、license 与 LICENSE 均准确。
3. 更新版本、`package-lock.json` 中的两处版本号和 CHANGELOG，按命令错误提示补齐元数据。
4. 重新安装并验证锁文件，运行：

   ```sh
   npm test
   npm run check
   npm run release:check
   npm pack --dry-run
   npm publish --dry-run
   ```

5. 检查实际归档内容后，在维护者明确授权的账号下手动发布。`npm publish --dry-run` 只是演练，不算发布完成。
6. 发布后把 `npm pack` 生成的 `.tgz` 上传到 GitHub Release 的 Assets，并打上对应 tag。

已发布的 npm 版本无法撤回，只能 `npm deprecate` 标注；发布前务必核对版本号与包内容。仓库没有自动 npm 发布任务，也不需要在 CI 添加 npm token。
