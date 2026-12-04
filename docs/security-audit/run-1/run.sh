#!/usr/bin/env bash
# Sandbox runner v3 (bwrap, sealed). $1 = single shell command string.
#
# Filesystem (nothing else on the host is visible to target code):
#   /            capped tmpfs (64 MiB)  - fresh minimal root
#   /usr         trusted OS toolchain, ro
#   /etc         curated config files only (resolv/nss/hosts/ssl/passwd/...)
#   /src         TARGET repo, ro; .env masked (/dev/null); .local/ tmpfs-masked
#                except .local/goalie-features-<id>/tools/pg0 (ro)
#   /opt/node    the target's own node 24.14 toolchain, ro
#   /tmp/rw      sealed tmpfs (128 MiB): cumulative-bounded RAM-backed scratch.
#                Persisted between invocations as ONE tar file
#                ($SCRATCH/.sandbox-scratch.tar, host-side, fsize-capped).
# Host home, ambient .env files, /root, other agents' dirs and the retained
# artifacts/ tree are NOT mounted. Target writes no other host bytes.
#
# Isolation: new user/mnt/pid/ipc/uts/cgroup/net namespaces; only lo (up).
# Memory: whole sandbox inside a systemd user scope with MemoryMax=2G (covers
# tmpfs + processes); prlimit --rss still caps per-process. Falls back to
# prlimit-only if systemd-run is unavailable.
# Limits: CPU 150 s, inner pids ulimit 512, file size 64 MiB, wall 240 s
# (bwrap), outer hard timeout 300 s. Env: --clearenv + explicit allowlist only.
set -euo pipefail
SCRATCH=${SCRATCH:?SCRATCH must be an absolute agent scratch dir}
TAR=$SCRATCH/.sandbox-scratch.tar
touch "$TAR"
TARGET=${TARGET:?TARGET must be the absolute path of the repository root to audit}
NODE_DIR=${NODE_DIR:?NODE_DIR must point at the Node 24.14 toolchain to bind}
PG0=${PG0:?PG0 must point at the pg0 binary to bind}
CMD=$1
export SCRATCH TAR TARGET NODE_DIR PG0 CMD

WB() {
  timeout 240 prlimit --cpu=150 --rss=1610612736 --nproc=2048 --fsize=67108864 \
    bwrap \
    --unshare-all --die-with-parent --cap-add cap_net_admin \
    --size 67108864 --tmpfs / \
    --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib64 /lib64 \
    --symlink usr/sbin /sbin --dev /dev --proc /proc --tmpfs /root --tmpfs /home \
    --ro-bind /usr /usr \
    --tmpfs /etc \
    --ro-bind /etc/resolv.conf /etc/resolv.conf \
    --ro-bind /etc/nsswitch.conf /etc/nsswitch.conf \
    --ro-bind /etc/hosts /etc/hosts \
    --ro-bind /etc/hostname /etc/hostname \
    --ro-bind /etc/localtime /etc/localtime \
    --ro-bind /etc/passwd /etc/passwd \
    --ro-bind /etc/group /etc/group \
    --ro-bind /etc/mime.types /etc/mime.types \
    --ro-bind /etc/ssl /etc/ssl \
    --ro-bind "$TARGET" /src \
    --ro-bind /dev/null /src/.env \
    --tmpfs /src/.local \
    --ro-bind "$PG0" /src/.local/goalie-features-<id>/tools/pg0 \
    --ro-bind "$NODE_DIR" /opt/node \
    --size 134217728 --tmpfs /tmp/rw \
    --ro-bind "$TAR" /tmp/in.tar \
    --bind "$TAR" /tmp/out.tar \
    --clearenv \
    --setenv HOME /tmp/rw --setenv TMPDIR /tmp/rw \
    --setenv PATH /opt/node/bin:/usr/bin:/usr/sbin:/bin:/sbin \
    --setenv LANG C.UTF-8 --setenv LC_ALL C.UTF-8 --setenv TZ UTC \
    --setenv NODE_ENV test \
    --setenv XDG_CACHE_HOME /tmp/rw/.cache --setenv XDG_CONFIG_HOME /tmp/rw/.config \
    --setenv OPENSSL_CONF /dev/null --setenv GNUPGHOME /tmp/rw \
    --setenv CMD "$CMD" \
    --chdir /src \
    /usr/bin/sh -c '
      ip link set lo up 2>/dev/null || true
      ulimit -p 512
      [ -s /tmp/in.tar ] && tar xf /tmp/in.tar -C /tmp/rw 2>/dev/null
      rc=0
      /usr/bin/sh -c "$CMD" || rc=$?
      trc=0
      tar cf /tmp/out.tar --exclude='./dbinst*' --exclude='./.pg0' --exclude='./.cache' --exclude='./.npm' --exclude='./.bun' --exclude='*pg0-home*' -C /tmp/rw . 2>/tmp/rw/.tar-err || trc=$?
      if [ $trc -ne 0 ]; then printf "PERSIST-FAIL tar rc=%s %s\n" "$trc" "$(head -c 300 /tmp/rw/.tar-err 2>/dev/null)"; exit $trc; fi
      exit $rc
    '
}
export -f WB

if command -v systemd-run >/dev/null 2>&1 && systemd-run --user --scope --quiet -p MemoryMax=2G -p TasksMax=600 /bin/true 2>/dev/null; then
  exec systemd-run --user --scope --quiet -p MemoryMax=2G -p TasksMax=600 \
    bash -c 'WB'
else
  exec bash -c 'WB'
fi
