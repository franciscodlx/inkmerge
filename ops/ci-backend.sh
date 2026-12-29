#!/usr/bin/env bash
# Starts the local Amplify backend on a CI runner. It needs Docker and no AWS account.
set -euo pipefail

if ! aws amplifygen3 help >/dev/null 2>&1; then
  work="$(mktemp -d)"
  curl -fsS -o "$work/aws.zip" https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip
  unzip -q "$work/aws.zip" -d "$work"
  sudo "$work/aws/install" --update
fi
mkdir -p ~/.aws
[ -f ~/.aws/config ] || printf '[default]\nregion = us-east-1\n' >~/.aws/config

nohup aws amplifygen3 local run >local-backend.log 2>&1 </dev/null &
for _ in $(seq 60); do
  # The dev server starts last, after the migrations.
  if curl -fs -o /dev/null http://localhost:7310/api/health; then
    echo "The local backend is ready."
    exit 0
  fi
  sleep 3
done
cat local-backend.log
exit 1
