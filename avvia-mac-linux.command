#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Manca Node.js: scaricalo da https://nodejs.org, installalo e riapri questo file."
  read -r _
  exit 1
fi
node server.js --apri
