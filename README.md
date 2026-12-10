# dsh-report-progress

让模型把当前工作进度实时上报到云端（textdb.online），任意浏览器可随时查看。

## 功能

- **`report_progress` 工具**：模型在开始/完成步骤、遇到阻塞、长任务前调用，推送一条带时间戳的进度记录。
- **`report-progress` skill**：告诉模型何时以及 how 上报；安装时自动写入 `~/.dsh/skills/report-progress/`。
- 云端文档：最新进度置顶，保留最近 40 条历史，含 `## Current` 概览。
- 只读状态接口：`GET /api/report-progress/status`。

## 安装

```sh
dsh plugin --profile web add <仓库地址或本地目录>
```

安装后确认 `report-progress` 条目为 `active`，刷新 Web 页面。

## 使用

模型会在合适时机自动调用 `report_progress`；你也可以直接说"上报进度"。
查看云端记录（公开可读）：

```
https://textdb.online/DB_rdfgjhnwji1kew_Pdesdhwh1sA13s9d8qjw2eu
```

## 定时自动上报（可选）

开启后，插件每 30 分钟主动请求模型一次，让模型总结当前工作状态并上报：

- 模型回答最后一行必须为 `working` 或 `finish`
  - `working`：继续下一次定时请求
  - `finish`：停止请求，直到**下一次你发消息或新开会话**才重新激活
- 你手动调用 `report_progress` 且 `status=done/finish` 也会停止定时请求

配置：

- `dbKey`（secret）：textdb 记录 key，默认已填好。
- `skillName`：skill 名称，默认 `report-progress`。
- `autoCheckin`：是否开启定时上报，默认 `false`。
- `checkinIntervalMs`：间隔毫秒数，默认 `1800000`（30 分钟），最小 `60000`。
- `checkinPrompt`：每次发给模型的提示词（留空用内置默认）。

## 注意

- textdb.online 免费服务：数据 30 天无访问会清理；每 IP 每日写操作限 500 次；写入请用 GET 方式（POST 在该站解析异常）。
- 记录是公开的，请勿上报敏感信息；key 建议保持随机。
