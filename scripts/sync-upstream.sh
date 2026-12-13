#!/usr/bin/env bash
# Traz as correcoes novas do Save Garage original (NotHGM) para o Vamp.
# Uso: bash scripts/sync-upstream.sh <commit-do-original-que-voce-ja-tem> [commit-novo, padrao: main]
# Ex.:  bash scripts/sync-upstream.sh v1.60.0 main
set -euo pipefail
BASE="${1:?informe a versao/commit do original que o Vamp ja tem (ex: v1.60.0)}"; NEW="${2:-main}"
git remote get-url upstream >/dev/null 2>&1 || git remote add upstream https://github.com/NotHGM/save-garage.git
git fetch upstream --tags
git diff --binary "$BASE" "upstream/$NEW" > /tmp/upstream.patch
git apply --3way /tmp/upstream.patch || echo "Ha conflitos: resolva os marcadores <<<<<<< e depois rode os testes."
echo "Pronto. O original foi de $BASE ate $NEW. Lembre de manter os textos Vamp e rodar os testes."
