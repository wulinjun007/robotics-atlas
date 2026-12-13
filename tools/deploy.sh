#!/usr/bin/env bash
# 幂等部署：仓库不存在就建，存在就推；Pages 未开就开。
# 用法：bash tools/deploy.sh
set -euo pipefail

OWNER="wulinjun007"
REPO="robotics-atlas"
DESC="全球机器人图谱：12 个场景域、76 家公司，按环境可控度与判断密度排列"

cd "$(dirname "$0")/.."

if ! git remote get-url origin >/dev/null 2>&1; then
  git remote add origin "https://github.com/${OWNER}/${REPO}.git"
fi

if gh repo view "${OWNER}/${REPO}" >/dev/null 2>&1; then
  echo "repo exists, pushing…"
  git push -u origin main
else
  echo "creating repo…"
  gh repo create "${REPO}" --public --source=. --remote=origin --push --description "${DESC}"
fi

if gh api "/repos/${OWNER}/${REPO}/pages" >/dev/null 2>&1; then
  echo "pages already enabled"
else
  echo "enabling pages…"
  gh api --method POST "/repos/${OWNER}/${REPO}/pages" \
    -f "source[branch]=main" -f "source[path]=/" >/dev/null
fi

echo "https://${OWNER}.github.io/${REPO}/"
