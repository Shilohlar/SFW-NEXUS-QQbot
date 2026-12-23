#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
install -d -m 700 -o 1000 -g 1000 state
if [[ ! -s config.env ]]; then
  read -rp "QQ AppID: " id
  read -rsp "QQ AppSecret: " secret
  echo
  [[ "$id" =~ ^[0-9]{4,24}$ && "$secret" =~ ^[a-zA-Z0-9_.+/=-]{8,256}$ ]] || { echo "配置格式不正确"; exit 1; }
  printf 'QQBOT_APP_ID=%s\nQQBOT_APP_SECRET=%s\n' "$id" "$secret" > config.env
  unset secret
fi
docker compose up --no-build -d bot
for i in {1..35}; do
  if docker compose logs --since 90s bot 2>/dev/null | grep -q 'QQ 网关已就绪'; then
    if [[ ! -f state/group.json ]] && ! grep -q '^QQBOT_GROUP_OPENID=.' config.env; then
      docker compose exec -T bot node group.js pair
    else
      echo '已配置测试群，请在群里 @机器人 并发送 /帮助'
    fi
    exit 0
  fi
  sleep 1
done
echo '尚未确认网关就绪。请检查应用配置和 QQ 权限。重新生成配对口令可运行 docker compose exec -T bot node group.js pair。'
exit 1
