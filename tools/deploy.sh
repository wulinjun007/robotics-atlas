#!/usr/bin/env bash
# 幂等部署：仓库不存在就建，存在就推；Pages 未开就开。
# 用法：bash tools/deploy.sh
#
# 注意：本机全局 git insteadOf 会把 https://github.com/ 改写到只读镜像 ghfast.top。
# 用大小写变体 https://GitHub.com/ 作为远端地址可以绕开字符串前缀匹配（GitHub 主机名不区分大小写），
# 同时仍能命中 gh 的 credential helper。
set -euo pipefail

OWNER="wulinjun007"
REPO="robotics-atlas"
DESC="全球机器人图谱：12 个场景域、76 家公司，按环境可控度与判断密度排列"
REMOTE="https://GitHub.com/${OWNER}/${REPO}.git"

cd "$(dirname "$0")/.."

if gh api "/repos/${OWNER}/${REPO}" >/dev/null 2>&1; then
  echo "repo exists"
else
  echo "creating repo…"
  gh repo create "${REPO}" --public --description "${DESC}" 2>&1 | grep -v "Name already exists" || true
fi

if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "${REMOTE}"
else
  git remote add origin "${REMOTE}"
fi

echo "pushing…"
git push -u origin main

if gh api "/repos/${OWNER}/${REPO}/pages" >/dev/null 2>&1; then
  echo "pages already enabled"
else
  echo "enabling pages…"
  gh api --method POST "/repos/${OWNER}/${REPO}/pages" \
    -f "source[branch]=main" -f "source[path]=/" >/dev/null
fi

echo "https://${OWNER}.github.io/${REPO}/"
