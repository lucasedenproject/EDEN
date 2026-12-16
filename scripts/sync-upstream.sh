#!/usr/bin/env bash
# Traz as correcoes e as novidades do Save Garage original (NotHGM) para o Vamp.
#
#   bash scripts/sync-upstream.sh            so mostra o que o original tem de novo (nao muda nada)
#   bash scripts/sync-upstream.sh --apply    traz tudo ate a ultima versao do original
#
# As duas pontas do diff sao commits do PROPRIO original (a tag da versao que o Vamp tem hoje e
# a tag mais nova), entao o patch so tem o que o original mudou. O que e so do Vamp (login do
# site, contas, Admin, pt-BR, marca) fica do jeito dele.
set -euo pipefail
cd "$(dirname "$0")/.."

APPLY=0
if [ "$#" -gt 0 ] && [ "$1" = "--apply" ]; then APPLY=1; fi

UPSTREAM_URL="https://github.com/NotHGM/save-garage.git"
git remote get-url upstream >/dev/null 2>&1 || git remote add upstream "$UPSTREAM_URL"
git fetch upstream --tags --quiet

BASE_VER="$(sed -n "s/^VERSION = '\([^']*\)'.*/\1/p" engine/app.py | head -1)"
BASE_TAG="v$BASE_VER"
NEW_TAG="$(git tag -l 'v*' --sort=-v:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -1)"

if [ -z "$NEW_TAG" ]; then
  echo "Nao achei as versoes do original. Confira a internet e rode de novo."
  exit 1
fi

if [ "$BASE_TAG" = "$NEW_TAG" ]; then
  echo "O Vamp ja esta na ultima versao do original ($NEW_TAG)."
  exit 0
fi

echo "Vamp hoje: $BASE_TAG   Original agora: $NEW_TAG"
echo "Commits novos do original: $(git rev-list --count "$BASE_TAG..upstream/main")"

if [ "$APPLY" -eq 0 ]; then
  git diff --stat "$BASE_TAG" upstream/main | tail -25
  echo
  echo "Para trazer tudo: bash scripts/sync-upstream.sh --apply"
  exit 0
fi

PATCH="$(mktemp)"
git diff --binary "$BASE_TAG" upstream/main > "$PATCH"
if git apply --3way "$PATCH"; then
  NEW_VER="$NEW_TAG"
  NEW_VER="$NEW_VER#v"
  python3 - "$NEW_VER" <<'PY'
import pathlib, re, sys
p = pathlib.Path('engine/app.py')
t = p.read_text(encoding='utf-8')
t2 = re.sub(r"^VERSION = '[^']*'", "VERSION = '" + sys.argv[1] + "'", t, count=1, flags=re.M)
p.write_text(t2, encoding='utf-8')
print('Versao do Vamp agora: ' + sys.argv[1])
PY
  echo
  echo "Pronto: o Vamp foi de $BASE_TAG ate $NEW_TAG."
  echo "Agora: rode os testes (python3 -m pytest tests -q), confira a marca nos textos novos e"
  echo "abra a tela de conexao, o login do site e o painel Admin antes de enviar para o GitHub."
else
  echo
  echo "Ha conflitos: resolva os marcadores <<<<<<< nos arquivos acima (mantenha o que e do Vamp)"
  echo "e rode os testes. Nada foi perdido: o patch esta em $PATCH."
  exit 1
fi
