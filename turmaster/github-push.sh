#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${1:-}"
if [ -z "$REPO_URL" ]; then
  echo "Foydalanish: bash github-push.sh https://github.com/<USERNAME>/<REPO_NOMI>.git"
  exit 1
fi

if [ ! -d ".git" ]; then
  git init
fi

git add .
git commit -m "TurMaster: turnir, random raqib va reyting tizimi" || echo "Yangi o'zgarish topilmadi, mavjud commit ishlatiladi."
git branch -M main

if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REPO_URL"
else
  git remote add origin "$REPO_URL"
fi

git push -u origin main
