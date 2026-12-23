# SFW NEXUS QQbot

面向《明日方舟：终末地》的非官方 QQ 查询机器人。用腾讯 QQ 机器人 Node.js SDK 接收指令，读取 [SFW NEXUS](https://sfwnexus.com/) 的公开日历和图鉴。当前版本只响应查询，无需玩家登录，也不接收账号凭据。

## 先在终端试用

准备 Node.js 22.14 或更高版本及 pnpm。查询需要联网，单元测试使用虚构的数据。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
node query.js /活动
node query.js /干员 大潘
node query.js /版本日历 第2页
```

| 指令 | 内容 |
| --- | --- |
| /帮助 | 指令列表 |
| /活动、/当期活动 | 正在进行和即将开始的活动 |
| /即将结束 | 48 小时内到期的活动、兑换和领奖 |
| /卡池 | 角色寻访和武库申领 |
| /版本日历、/日历 | 按开始时间回看当期日程 |
| /活动 关键词 | 查询详情和来源，支持活动名与概率提升对象 |
| /干员 名称、/武器 名称 | 图鉴摘要和模糊搜索 |

每页最多六条，指令末尾可加空格和「第2页」。时间均为北京时间，暂定节点以游戏公告为准。活动信息来自 [网站日历](https://sfwnexus.com/community/calendar.html)，图鉴见 [干员与武器](https://sfwnexus.com/community/calendar.html#operators)。上游未更新时可能返回缓存或缺少数据。本站与游戏发行方无隶属关系。

## 接入 QQ

1. 在 [QQ 开放平台](https://bot.q.qq.com/) 准备自己的机器人应用，配置相应的消息权限与测试范围。
2. 在运行环境的密钥管理中设置 `QQBOT_APP_ID` 和 `QQBOT_APP_SECRET`。不要把密钥写入代码、日志或提交到 Git。
3. 运行 `pnpm start`，在允许的私聊或群聊中发送 `/帮助`。本项目用 SDK 默认的 WebSocket 连接方式，不需要配置网站账号或数据库。
4. 默认发文字。需要图片时，安装支持中文的字体和浏览器，设置 `QQBOT_IMAGES=1`。默认使用 Microsoft Edge，也可设置 `QQBOT_BROWSER=chrome` 使用已安装的 Chrome。浏览器渲染或发送图片失败时尝试回复文字。

## 数据和许可

机器人仅请求 `/api/calendar`、`/community/catalog.json` 和 `/community/atlas.json`，在本地匹配关键词，未实现账号绑定、私人练度、定时推送或竞速榜。QQ 平台联调需自行配置应用。`package.json` 中的 `private` 用于防止误发到 npm。

本仓库原创代码采用 [MIT 许可证](LICENSE)。游戏数据、第三方依赖和外部网站各自保留原有权利和许可。
