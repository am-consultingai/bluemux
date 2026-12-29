#!/usr/bin/env bash
# Sets up bluemux from this folder: checks the computer, gets what is missing, builds, and installs it so that it
# starts with the computer. Works on Linux, macOS and WSL. Running it again updates or repairs an installation.
#
#   ./setup.sh                 check, build and install
#   ./setup.sh --not-install   check and build only
#
# Nothing here needs administrator rights, except tmux when it is missing: then you are asked first.
# Written for bash 3.2, which is what macOS has.

set -euo pipefail

MIN_NODE_MAJOR=22
MIN_NODE_MINOR=13
MIN_DISK_MB=3000
MIN_MEMORY_MB=2500
DEFAULT_PORT=28022
HEALTH_WAIT_SECONDS=60

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
TOOLS="${XDG_DATA_HOME:-$HOME/.local/share}/bluemux"
COMMAND_FILE="$HOME/.local/bin/bluemux"
COMMAND_MARKER="Written by bluemux setup.sh"
ORIGINAL_PATH="$PATH"

IS_INSTALL=1
IS_CHECK_ONLY=0
ASSUME_YES=0

usage() {
  cat <<EOF
Usage: ./setup.sh [options]

  --not-install   Check and build only. Nothing outside this folder changes, except for the tools in
                  $TOOLS
  --check         Only check whether this computer is ready
  --port PORT     Address to install bluemux at (default: $DEFAULT_PORT, or what an earlier setup used)
  -y, --yes       Don't ask before installing tmux
  -h, --help      Show this
EOF
}

if [ -t 1 ]; then BOLD=$'\033[1m'; GREEN=$'\033[32m'; YELLOW=$'\033[33m'; RED=$'\033[31m'; OFF=$'\033[0m'
else BOLD=''; GREEN=''; YELLOW=''; RED=''; OFF=''; fi

step() { printf '\n%s%s%s\n' "$BOLD" "$1" "$OFF"; }
ok() { printf '  %sok%s    %s\n' "$GREEN" "$OFF" "$1"; }
note() { printf '  %snote%s  %s\n' "$YELLOW" "$OFF" "$1"; }
PROBLEMS=0
problem() { printf '  %sfix%s   %s\n' "$RED" "$OFF" "$1"; PROBLEMS=$((PROBLEMS + 1)); }
hint() { printf '        %s\n' "$1"; }
die() { printf '\n%serror:%s %s\n' "$RED" "$OFF" "$1" >&2; exit 1; }
has() { command -v "$1" >/dev/null 2>&1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --not-install|--no-install) IS_INSTALL=0 ;;
    --check) IS_CHECK_ONLY=1 ;;
    --port) [ $# -ge 2 ] || die "--port needs a number"; shift; PORT="$1" ;;
    --port=*) PORT="${1#--port=}" ;;
    -y|--yes) ASSUME_YES=1 ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; die "unknown option: $1" ;;
  esac
  shift
done
if [ -n "${PORT:-}" ]; then
  case "$PORT" in *[!0-9]*) die "not a port: $PORT" ;; esac
  { [ "$PORT" -ge 1024 ] && [ "$PORT" -le 65535 ]; } || die "the port must be between 1024 and 65535"
  export PORT
fi

# --- What kind of computer is this? ---

is_wsl() { [ -n "${WSL_DISTRO_NAME:-}" ] || grep -qi microsoft /proc/version 2>/dev/null; }

explain_windows() {
  cat >&2 <<'EOF'

bluemux runs in WSL, the Linux that comes with Windows, not in Git Bash or PowerShell.

  1. If you don't have WSL yet, open PowerShell and run:   wsl --install
     Then restart Windows, and open "Ubuntu" from the Start menu once to choose a user name.
  2. In that Ubuntu window, run:

     git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh

EOF
  if has wsl.exe; then
    printf 'WSL on this computer:\n' >&2
    WSL_UTF8=1 wsl.exe -l -v 2>/dev/null | tr -d '\r\000' >&2 || printf '  not set up yet\n' >&2
  fi
  exit 1
}

case "$(uname -s)" in
  Darwin) SYSTEM=mac ;;
  Linux) if is_wsl; then SYSTEM=wsl; else SYSTEM=linux; fi ;;
  MINGW*|MSYS*|CYGWIN*) explain_windows ;;
  *) die "bluemux runs on macOS, Linux and Windows with WSL, not on $(uname -s)" ;;
esac
case "$(uname -m)" in
  x86_64|amd64) ARCH=x64 ;;
  arm64|aarch64) ARCH=arm64 ;;
  *) die "bluemux needs a 64-bit Intel, AMD or ARM processor, not $(uname -m)" ;;
esac

# --- Checks ---

step "Checking this computer"

if [ "$(id -u)" = 0 ]; then
  problem "Don't run this as root. bluemux gives access to the terminals of the user it belongs to."
fi

case "$SYSTEM" in
  mac) ok "macOS $(sw_vers -productVersion) ($ARCH)" ;;
  linux) ok "Linux ($ARCH)" ;;
  wsl)
    # WSL 1 has no real Linux kernel: its version is 4.4.0-*-Microsoft
    case "$(uname -r)" in
      4.4.*-Microsoft) problem "This is WSL 1. In PowerShell, run: wsl --set-version ${WSL_DISTRO_NAME:-<name>} 2" ;;
      *) ok "Windows with WSL 2 ($ARCH)" ;;
    esac
    case "$ROOT" in
      /mnt/[a-z]|/mnt/[a-z]/*)
        problem "This folder is on a Windows drive, where building is very slow and can fail. Clone into Linux instead:"
        hint "git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh" ;;
    esac ;;
esac

if [ "$SYSTEM" != mac ] && ls /lib/ld-musl-* >/dev/null 2>&1; then
  problem "This Linux uses musl (Alpine), for which bluemux has no terminal library."
fi

[ -w "$ROOT" ] || problem "This folder can't be written to: $ROOT"

free_mb="$(df -Pm "$ROOT" | awk 'NR==2 {print $4}')"
if [ "$free_mb" -lt "$MIN_DISK_MB" ]; then problem "Only $free_mb MB of disk space are free, and $MIN_DISK_MB MB are needed."
else ok "Disk space"; fi

if [ "$SYSTEM" = mac ]; then memory_mb=$(($(sysctl -n hw.memsize) / 1048576))
else memory_mb="$(awk '/^(MemAvailable|SwapFree):/ {sum += $2} END {print int(sum / 1024)}' /proc/meminfo)"; fi
if [ "$memory_mb" -lt "$MIN_MEMORY_MB" ]; then note "Only $memory_mb MB of memory are free. If the build is stopped, close other programs and run this again."
else ok "Memory"; fi

for tool in curl tar; do has "$tool" || problem "$tool is missing."; done

if has systemctl; then
  # Not set in every way of opening a shell
  export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
fi
if [ "$SYSTEM" != mac ] && [ "$IS_INSTALL" = 1 ]; then
  if has systemctl && systemctl --user show-environment >/dev/null 2>&1; then
    ok "systemd, to start bluemux with the computer"
  elif [ "$SYSTEM" = wsl ]; then
    problem "systemd is off in this WSL. Run these, the second one in PowerShell, and open WSL again:"
    hint "printf '[boot]\\nsystemd=true\\n' | sudo tee -a /etc/wsl.conf"
    hint "wsl --shutdown      (this closes everything that runs in WSL)"
  else
    problem "systemd doesn't run for your user. Without it, use ./setup.sh --not-install and start bluemux yourself."
  fi
fi

if [ "$SYSTEM" = wsl ] && [ "$IS_INSTALL" = 1 ]; then
  if /mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe -NoProfile -Command exit </dev/null >/dev/null 2>&1; then
    ok "Windows, for the Start menu"
  else
    note "Windows programs can't be started from this WSL, so bluemux won't be in the Start menu."
  fi
fi

# tmux is the only thing that needs the package manager
tmux_command() {
  if [ "$SYSTEM" = mac ]; then
    if has brew; then echo "brew install tmux"; fi
  elif has apt-get; then echo "sudo apt-get update && sudo apt-get install -y tmux"
  elif has dnf; then echo "sudo dnf install -y tmux"
  elif has pacman; then echo "sudo pacman -S --noconfirm tmux"
  elif has zypper; then echo "sudo zypper install -y tmux"
  fi
}
offer_tmux() {
  local command answer
  command="$(tmux_command)"
  if [ -z "$command" ]; then
    problem "tmux is missing."
    if [ "$SYSTEM" = mac ]; then hint "Install Homebrew from https://brew.sh, then run: brew install tmux"; fi
    return
  fi
  if [ "$IS_CHECK_ONLY" = 0 ]; then
    if [ "$ASSUME_YES" = 1 ]; then answer=y
    elif [ -t 0 ]; then
      printf '  tmux is missing. Run this now?\n        %s\n  [Y/n] ' "$command"
      read -r answer
    else answer=n; fi
    case "$answer" in
      ''|[Yy]*) if bash -c "$command" && has tmux; then return; fi ;;
    esac
  fi
  problem "tmux is missing. Run this, and then this setup again:"
  hint "$command"
}
has tmux || offer_tmux
if has tmux; then
  tmux_version="$(tmux -V | sed -E 's/[^0-9]*([0-9]+).*/\1/')"
  case "$tmux_version" in
    ''|*[!0-9]*) note "The version of tmux is unknown: $(tmux -V)" ;;
    *) if [ "$tmux_version" -ge 3 ]; then ok "$(tmux -V)"; else problem "$(tmux -V) is too old. bluemux needs tmux 3.0 or newer."; fi ;;
  esac
fi

if has claude; then ok "Claude Code"; else
  note "Claude Code is not installed. bluemux works without it, but this is what it is for:"
  hint "curl -fsSL https://claude.ai/install.sh | bash"
fi

health() { curl -fsS -m 3 "http://localhost:$1/api/health" 2>/dev/null || true; }
unit_port() {
  sed -nE 's/^Environment="PORT=([0-9]+)"$/\1/p; s/.*<key>PORT<\/key><string>([0-9]+)<.*/\1/p' \
    "${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/bluemux.service" \
    "$HOME/Library/LaunchAgents/com.am-consultingai.bluemux.plist" 2>/dev/null | head -n 1
}
TARGET_PORT="${PORT:-$(unit_port || true)}"
TARGET_PORT="${TARGET_PORT:-$DEFAULT_PORT}"
IS_UPDATE=0
if has git && [ -d "$ROOT/.git" ] && [ -d "$ROOT/.next" ]; then
  case "$(health "$TARGET_PORT")" in *'"app":"bluemux"'*) IS_UPDATE=1 ;; esac
fi
if [ "$IS_INSTALL" = 0 ] && [ "$IS_UPDATE" = 1 ] && [ "$IS_CHECK_ONLY" = 0 ] && grep -qF "$ROOT/bin/bluemux.js" "$COMMAND_FILE" 2>/dev/null; then
  problem "bluemux runs from this folder. To update it: ./setup.sh   To only build, stop it first: bluemux service uninstall"
fi
if [ "$IS_INSTALL" = 1 ]; then
  if (exec 3<>"/dev/tcp/127.0.0.1/$TARGET_PORT") 2>/dev/null; then
    case "$(health "$TARGET_PORT")" in
      *'"app":"bluemux"'*) ok "bluemux already runs at port $TARGET_PORT and will be updated" ;;
      *) problem "Another program uses port $TARGET_PORT. Choose another one: ./setup.sh --port 28023" ;;
    esac
  else ok "Port $TARGET_PORT is free"; fi
fi

# --- Node.js and pnpm. Those of the system stay as they are ---

node_is_new_enough() {
  "$1" -e "const [a, b] = process.versions.node.split('.').map(Number); process.exit(a > $MIN_NODE_MAJOR || (a === $MIN_NODE_MAJOR && b >= $MIN_NODE_MINOR) ? 0 : 1)" 2>/dev/null
}
WANTED_NODE="$(sed -n 's/^nodejs //p' "$ROOT/.tool-versions")"
WANTED_PNPM="$(sed -n 's/^pnpm //p' "$ROOT/.tool-versions")"
NODE_OS=linux; [ "$SYSTEM" != mac ] || NODE_OS=darwin
NODE_NAME="node-v$WANTED_NODE-$NODE_OS-$ARCH"

NODE=''
if has node && node_is_new_enough "$(command -v node)"; then
  NODE="$(node -p process.execPath)"
  ok "Node.js $("$NODE" -v)"
elif [ -x "$TOOLS/$NODE_NAME/bin/node" ]; then
  NODE="$TOOLS/$NODE_NAME/bin/node"
  ok "Node.js v$WANTED_NODE, bluemux's own copy"
elif has node; then note "Node.js $(node -v) is too old. bluemux gets its own copy of v$WANTED_NODE; yours stays as it is."
else note "Node.js is missing. bluemux gets its own copy of v$WANTED_NODE."; fi

if [ "$PROBLEMS" -gt 0 ]; then
  if [ "$PROBLEMS" = 1 ]; then die "one thing has to be fixed first. See \"fix\" above."; fi
  die "$PROBLEMS things have to be fixed first. See \"fix\" above."
fi
if [ "$IS_CHECK_ONLY" = 1 ]; then printf '\nThis computer is ready for bluemux.\n'; exit 0; fi

sha256() { if has sha256sum; then sha256sum "$1"; else shasum -a 256 "$1"; fi | awk '{print $1}'; }

if [ -z "$NODE" ]; then
  step "Getting Node.js v$WANTED_NODE"
  mkdir -p "$TOOLS"
  download="$(mktemp -d "$TOOLS/download.XXXXXX")"
  trap 'rm -rf "$download"' EXIT
  source_url="https://nodejs.org/dist/v$WANTED_NODE"
  curl -fSL --retry 3 --progress-bar -o "$download/node.tar.gz" "$source_url/$NODE_NAME.tar.gz"
  curl -fsSL --retry 3 -o "$download/sums" "$source_url/SHASUMS256.txt"
  expected="$(awk -v name="$NODE_NAME.tar.gz" '$2 == name {print $1}' "$download/sums")"
  if [ -z "$expected" ] || [ "$(sha256 "$download/node.tar.gz")" != "$expected" ]; then
    die "the download of Node.js is damaged. Run this again."
  fi
  tar -xzf "$download/node.tar.gz" -C "$download"
  rm -rf "${TOOLS:?}/$NODE_NAME"
  mv "$download/$NODE_NAME" "$TOOLS/$NODE_NAME"
  rm -rf "$download"
  trap - EXIT
  NODE="$TOOLS/$NODE_NAME/bin/node"
  ok "$TOOLS/$NODE_NAME"
fi
# Only for this script: the terminals in bluemux keep the PATH you have
PATH="$(dirname "$NODE"):$PATH"

if ! has pnpm || [ "$(cd "$ROOT" && pnpm -v 2>/dev/null)" != "$WANTED_PNPM" ]; then
  pnpm_folder="$TOOLS/pnpm-$WANTED_PNPM"
  if [ ! -x "$pnpm_folder/node_modules/.bin/pnpm" ]; then
    step "Getting pnpm $WANTED_PNPM"
    mkdir -p "$pnpm_folder"
    npm install --prefix "$pnpm_folder" --no-audit --no-fund --loglevel=error "pnpm@$WANTED_PNPM"
  fi
  PATH="$pnpm_folder/node_modules/.bin:$PATH"
fi
export PATH

# --- Build ---

install_packages() {
  # The desktop app for macOS is built from the same source, but isn't needed here
  ELECTRON_SKIP_BINARY_DOWNLOAD=1 CI=1 pnpm install --frozen-lockfile "$@"
}
build() {
  local log
  log="$(mktemp "${TMPDIR:-/tmp}/bluemux-build.XXXXXX")"
  if ! env -u NODE_ENV -u PORT -u HOST NEXT_TELEMETRY_DISABLED=1 pnpm build >"$log" 2>&1; then
    tail -n 40 "$log" >&2
    die "the build failed. The whole log: $log"
  fi
  rm -f "$log"
  ok "Built"
}
copy_source() {
  # Without files that git ignores, and those deleted but not yet committed
  (cd "$ROOT" && git ls-files -co --exclude-standard -z | while IFS= read -r -d '' file; do
    if [ -e "$file" ] || [ -L "$file" ]; then printf '%s\0' "$file"; fi
  done | tar --null -T - -cf -) | tar -xf - -C "$1"
}

cd "$ROOT"
if [ "$IS_UPDATE" = 0 ]; then
  step "Installing the packages bluemux is made of"
  install_packages
  step "Building (a minute or two)"
  build
else
  # The running server reads its files when it needs them, so a build in this folder would break it meanwhile
  step "Preparing the update. bluemux keeps running"
  mkdir -p "$TOOLS"
  staging="$(mktemp -d "$TOOLS/update.XXXXXX")"
  trap 'rm -rf "$staging"' EXIT
  copy_source "$staging"
  cd "$staging"
  install_packages
  step "Building (a minute or two)"
  build
  cd "$ROOT"
  install_packages --reporter=silent
  rm -rf .next.previous dist.previous
  for folder in .next dist; do
    if [ -e "$folder" ]; then mv "$folder" "$folder.previous"; fi
    mv "$staging/$folder" "$folder"
  done
fi

if [ "$IS_INSTALL" = 0 ]; then
  printf '\nbluemux is built, but not installed. Start it with:\n\n  %q %q\n\nTo install it: ./setup.sh\n' "$NODE" "$ROOT/bin/bluemux.js"
  exit 0
fi

# --- Install ---

step "Installing"

if [ -e "$COMMAND_FILE" ] && ! grep -q "$COMMAND_MARKER" "$COMMAND_FILE" 2>/dev/null; then
  note "$COMMAND_FILE exists and was left alone."
else
  mkdir -p "$(dirname "$COMMAND_FILE")"
  printf '#!/bin/sh\n# %s\nexec %q %q "$@"\n' "$COMMAND_MARKER" "$NODE" "$ROOT/bin/bluemux.js" >"$COMMAND_FILE"
  chmod +x "$COMMAND_FILE"
  ok "The command: bluemux"
  case ":$ORIGINAL_PATH:" in
    *":$HOME/.local/bin:"*) ;;
    *) note "To use it by name, add ~/.local/bin to your PATH. Until then: ~/.local/bin/bluemux" ;;
  esac
fi

# With your PATH, which the terminals in bluemux get
bluemux() { PATH="$ORIGINAL_PATH" "$NODE" "$ROOT/bin/bluemux.js" "$@"; }
bluemux service install | sed 's/^/        /'
if [ "$SYSTEM" = wsl ]; then
  bluemux shortcut install 2>&1 | sed 's/^/        /' || note "bluemux works, but could not be added to the Windows Start menu."
fi

waited=0
until case "$(health "$TARGET_PORT")" in *'"app":"bluemux"'*) true ;; *) false ;; esac; do
  waited=$((waited + 1))
  if [ "$waited" -ge "$HEALTH_WAIT_SECONDS" ]; then
    if [ "$SYSTEM" = mac ]; then hint "See ~/Library/Logs/bluemux.log"; else journalctl --user -u bluemux.service -n 20 --no-pager >&2 || true; fi
    if [ -d "$ROOT/.next.previous" ]; then hint "The build before this one is in .next.previous and dist.previous."; fi
    die "bluemux was installed, but doesn't answer at port $TARGET_PORT."
  fi
  sleep 1
done

rm -rf "$ROOT/.next.previous" "$ROOT/dist.previous"

step "bluemux is running at http://localhost:$TARGET_PORT"
[ "$SYSTEM" != wsl ] || echo "  Or open \"bluemux\" from the Windows Start menu."
echo "  It starts with the computer. To update it: git pull && ./setup.sh"
if [ "$SYSTEM" = wsl ]; then echo "  To remove it: bluemux service uninstall && bluemux shortcut uninstall"
else echo "  To remove it: bluemux service uninstall"; fi
