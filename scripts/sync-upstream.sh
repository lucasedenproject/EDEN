#!/usr/bin/env bash
# Traz as correcoes e as novidades do Save Garage original (NotHGM) para o Vamp.
#
#   bash scripts/sync-upstream.sh            so mostra o que o original tem de novo (nao muda nada)
#   bash scripts/sync-upstream.sh --apply    traz tudo ate a ultima versao do original
#
# O repositorio do Vamp nao tem o historico do original, entao nada de patch global: cada arquivo
# passa por uma fusao de tres vias (a versao que o Vamp tem, a versao do original que serviu de
# base e a versao nova do original). Arquivo que o Vamp nunca mexeu entra inteiro. Arquivo em que
# os dois mexeram na mesma linha fica com marcador de conflito e o script avisa no fim.
#
# No fim de toda atualizacao a marca e trocada sozinha: qualquer texto novo que venha dizendo
# "Save Garage" chega como "Vamp".
set -uo pipefail
cd "$(dirname "$0")/.."

APPLY=0
if [ "$#" -gt 0 ] && [ "$1" = "--apply" ]; then APPLY=1; fi

UPSTREAM_URL="https://github.com/NotHGM/save-garage.git"
git remote get-url upstream >/dev/null 2>&1 || git remote add upstream "$UPSTREAM_URL"
git fetch upstream --tags --quiet --force || { echo "Nao consegui falar com o GitHub."; exit 1; }

BASE_VER="$(sed -n "s/^VERSION = '\([^']*\)'.*/\1/p" engine/app.py | head -1)"
BASE_TAG="v$BASE_VER"
NEW_TAG="$(git tag -l 'v*' --sort=-v:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -1)"

if [ -z "$NEW_TAG" ]; then echo "Nao achei as versoes do original."; exit 1; fi
if [ "$BASE_TAG" = "$NEW_TAG" ]; then echo "O Vamp ja esta na ultima versao do original ($NEW_TAG)."; exit 0; fi

FILES="$(git diff --name-only "$BASE_TAG" "$NEW_TAG")"
echo "Vamp hoje: $BASE_TAG   Original agora: $NEW_TAG"
echo "Arquivos que o original mudou: $(printf '%s\n' "$FILES" | wc -l | tr -d ' ')"

if [ "$APPLY" -eq 0 ]; then
  git diff --stat "$BASE_TAG" "$NEW_TAG" | tail -25
  echo
  echo "Para trazer tudo: bash scripts/sync-upstream.sh --apply"
  exit 0
fi

TOUCHED=""
CONFLICTED=""
for f in $FILES; do
  case "$f" in
    tests/*|.github/*|docs/*|README*|CREDITS*|NOTICE*|*.md|*.MD) continue ;;
  esac
  T="$(mktemp)"; B="$(mktemp)"; M="$(mktemp)"
  if ! git show "$NEW_TAG:$f" > "$T" 2>/dev/null; then rm -f "$T" "$B" "$M"; continue; fi
  mkdir -p "$(dirname "$f")"
  if ! git show "$BASE_TAG:$f" > "$B" 2>/dev/null; then
    cp "$T" "$f"; TOUCHED="$TOUCHED $f"
  elif [ ! -f "$f" ] || cmp -s "$f" "$B"; then
    cp "$T" "$f"; TOUCHED="$TOUCHED $f"
  elif git merge-file -p "$f" "$B" "$T" > "$M"; then
    cp "$M" "$f"; TOUCHED="$TOUCHED $f"
  else
    cp "$M" "$f"; CONFLICTED="$CONFLICTED $f"
  fi
  rm -f "$T" "$B" "$M"
done

echo
echo "Arquivos atualizados:$TOUCHED"

# A MARCA: tudo o que veio do original dizendo "Save Garage" passa a dizer "Vamp".
python3 - <<'PY'
import pathlib
alvos = []
for pasta in ('ui', 'engine', 'tools'):
    for ext in ('*.js', '*.json', '*.css', '*.html', '*.py'):
        alvos += list(pathlib.Path(pasta).rglob(ext))
n = 0
for p in alvos:
    t = p.read_text(encoding='utf-8')
    if 'Save Garage' not in t and 'Save garage' not in t:
        continue
    p.write_text(t.replace('Save Garage', 'Vamp').replace('Save garage', 'Vamp'), encoding='utf-8')
    n += 1
print('Marca trocada em ' + str(n) + ' arquivo(s).')
PY

if [ -n "$CONFLICTED" ]; then
  echo
  echo "PRECISAM DE AJUSTE (os dois lados mexeram no mesmo lugar):$CONFLICTED"
  exit 1
fi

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
echo "Rode os testes e confira a tela de conexao, o login do site e o painel Admin."
