#!/usr/bin/env bash
# Paradev workspace setup: runs once when a workspace is created.
#   1. Turns on the repo's git hooks (strip AI co-author trailers).
#   2. Shows the git identity and warns if Codex's global attribution is still on.
#   3. Copies untracked local files (.env etc.) from the main checkout.
#   4. Reserves a block of dev-server ports for this workspace.
#   5. Installs dependencies for every app it can detect.
set -euo pipefail
. "$(dirname "$0")/lib.sh"

# Untracked/ignored files to copy from the main checkout, matched on file name.
COPY_PATTERNS='.env .env.* .dev.vars .secrets.* *.local.json *.pem'

WS="$(workspace_path)"
ROOT="$(root_path || true)"
cd "$WS"

# ---- 1. Git hooks --------------------------------------------------------------
# core.hooksPath lives in the shared repo config, so this covers every worktree.
git config core.hooksPath .githooks
chmod +x .githooks/* 2>/dev/null || true
log "Git hooks on (core.hooksPath = .githooks)."
log "Branch: $(git branch --show-current). Name it like t15-session-flow; rename with git branch -m <name> before the first push."

# ---- 2. Identity and attribution checks ---------------------------------------
log "git user.name:  $(git config user.name || echo 'NOT SET')"
log "git user.email: $(git config user.email || echo 'NOT SET')"
CODEX_CFG="${CODEX_HOME:-$HOME/.codex}/config.toml"
if command -v codex >/dev/null 2>&1 &&
  ! grep -Eq '^[[:space:]]*commit_attribution[[:space:]]*=[[:space:]]*""' "$CODEX_CFG" 2>/dev/null; then
  warn "Codex attribution is not off in $CODEX_CFG. Add: commit_attribution = \"\" (the hook strips it anyway)."
fi

# ---- 3. Copy local files -------------------------------------------------------
copy_local_files() {
  if [ -z "$ROOT" ]; then
    warn "Main checkout path not set; skipping local file copy."
    return
  fi
  if [ "$ROOT" = "$WS" ]; then
    log "Running in the main checkout; nothing to copy."
    return
  fi
  local copied=0 f name pat match
  # --others without --exclude-standard lists ignored files too;
  # --directory collapses fully-untracked dirs (node_modules/, .venv/) so this stays fast.
  while IFS= read -r -d '' f; do
    case "$f" in */) continue ;; esac
    name="${f##*/}"
    match=0
    for pat in $COPY_PATTERNS; do
      # shellcheck disable=SC2254
      case "$name" in $pat) match=1 && break ;; esac
    done
    [ "$match" = 1 ] || continue
    [ "$name" = config.local.json ] && continue # Paradev reads this from the root itself
    if [ -e "$WS/$f" ]; then
      log "Keeping existing $f"
      continue
    fi
    mkdir -p "$WS/$(dirname "$f")"
    cp -p "$ROOT/$f" "$WS/$f"
    log "Copied $f"
    copied=$((copied + 1))
  done < <(git -C "$ROOT" ls-files --others --directory --no-empty-directory -z)
  [ "$copied" -gt 0 ] || log "No local files to copy from $ROOT."
}

# ---- 5. Install dependencies -------------------------------------------------
rel() { if [ "$1" = "$WS" ]; then echo "./"; else echo "${1#"$WS"/}/"; fi; }

install_node() {
  local dir="$1" pm
  pm="$(node_pm "$dir")"
  require_cmd "$pm" "installing dependencies in $dir" || return 1
  log "Installing Node dependencies in $(rel "$dir") with $pm"
  (cd "$dir" && "$pm" install)
}

install_python() {
  local dir="$1"
  if [ -f "$dir/uv.lock" ] || { [ -f "$dir/pyproject.toml" ] && command -v uv >/dev/null 2>&1; }; then
    require_cmd uv "installing Python dependencies in $dir" || return 1
    log "Installing Python dependencies in $(rel "$dir") with uv"
    (cd "$dir" && uv sync)
  elif [ -f "$dir/poetry.lock" ]; then
    require_cmd poetry "installing Python dependencies in $dir" || return 1
    log "Installing Python dependencies in $(rel "$dir") with poetry"
    (cd "$dir" && poetry install)
  elif [ -f "$dir/requirements.txt" ]; then
    require_cmd python3 "installing Python dependencies in $dir" || return 1
    log "Installing Python dependencies in $(rel "$dir") into .venv"
    (cd "$dir" && { [ -d .venv ] || python3 -m venv .venv; } &&
      .venv/bin/pip install --quiet --upgrade pip &&
      .venv/bin/pip install -r requirements.txt)
  fi
}

install_deps() {
  local dir found=0
  while IFS= read -r dir; do
    if [ -f "$dir/package.json" ]; then
      # A sub-package without its own lockfile is a workspace member of the
      # root package; the root install already covers it.
      if [ "$dir" = "$WS" ] || has_node_lockfile "$dir" || [ ! -f "$WS/package.json" ]; then
        install_node "$dir"
        found=1
      fi
    fi
    if [ -f "$dir/uv.lock" ] || [ -f "$dir/poetry.lock" ] ||
      [ -f "$dir/requirements.txt" ] || [ -f "$dir/pyproject.toml" ]; then
      install_python "$dir"
      found=1
    fi
  done < <(candidate_dirs "$WS")
  [ "$found" = 1 ] || log "No package.json / requirements.txt / pyproject.toml found; nothing to install."
}

copy_local_files
if base="$(allocate_block "$WS")"; then
  log "Reserved ports $base-$((base + PORT_BLOCK_SIZE - 1)) for this workspace."
else
  warn "No free port block found; run.sh will fall back to any free port."
fi
install_deps
log "Setup complete. Start Claude Code or Codex and give it the task ID."
