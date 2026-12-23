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
| /基质 寒夜幽影 聚合工业 | 列出可用地点、三项基础属性和锁定词条，优先显示共刷组合 |
| /反查 敏捷提升 攻击提升 迸发 | 按一至三个完整词条反查武器 |
| /精锻 险关装甲 | 各属性升级区间和可用耗材举例 |
| /查轴 大潘 | 按标题、分类或简介搜索已过审战斗轴 |

每页最多六条，指令末尾可加空格和「第2页」。时间均为北京时间，暂定节点以游戏公告为准。活动信息来自 [网站日历](https://sfwnexus.com/community/calendar.html)，图鉴见 [干员与武器](https://sfwnexus.com/community/calendar.html#operators)。上游未更新时可能返回缓存或缺少数据。本站与游戏发行方无隶属关系。

## 接入 QQ

1. 在 [QQ 开放平台](https://bot.q.qq.com/) 准备自己的机器人应用，配置相应的消息权限与测试范围。
2. 在运行环境的密钥管理中设置 `QQBOT_APP_ID` 和 `QQBOT_APP_SECRET`。不要把密钥写入代码、日志或提交到 Git。
3. 设置 `QQBOT_GROUP_OPENID` 为 QQ 开放平台针对该应用下发的群标识，或设置 `QQBOT_STATE_DIR` 为本地私有目录后运行 `node group.js pair`。群号不能直接用作 OpenID。运行 `pnpm start`，在指定群中 @机器人 并发送配对指令。首次成功后只响应已配对群的查询。配对口令有效期为 15 分钟，勿在其他群发送。私聊及其他群消息将被忽略。
4. 默认发文字。需要图片时，安装支持中文的字体和浏览器，设置 `QQBOT_IMAGES=1`。默认使用 Microsoft Edge，也可设置 `QQBOT_BROWSER=chrome` 使用已安装的 Chrome。浏览器渲染或发送图片失败时尝试回复文字。

## Docker 部署

在独立的 Linux 目录中运行 `docker compose build`。使用 `docker compose run --rm --no-deps bot node smoke.js` 通过模拟群消息测试公开查询和图片渲染，此步骤不会发送 QQ 消息。初次启动执行 `sudo bash activate.sh`，按提示输入应用凭据并在测试群中配对。配置保存在仅部署用户可读的 `config.env`，配对信息保存在 `state/`。已配置的服务可直接用 `docker compose up -d` 启动。需要更新配对口令时在未绑定的实例中运行 `docker compose exec -T bot node group.js pair`。请勿公开配置、配对口令和容器环境。

## 数据和许可

查询使用网站公开日历、图鉴、基质和精锻页面内的数据，以及已审核的战斗轴列表。仅解析 JSON，关键词在本地匹配。未实现账号绑定、私人练度、定时推送或竞速榜。QQ 平台联调需自行配置应用。`package.json` 中的 `private` 用于防止误发到 npm。

本仓库原创代码采用 [MIT 许可证](LICENSE)。游戏数据、第三方依赖和外部网站各自保留原有权利和许可。
