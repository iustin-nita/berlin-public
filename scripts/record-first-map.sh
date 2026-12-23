#!/bin/bash
# Installs the app fresh three times, opens the first map and records the app's stacks meanwhile.
# The first drawing after an install compiles MapLibre's shaders on the main thread.
# Usage: UDID=<simulator> scripts/record-first-map.sh <output directory>
set -u
out=$1
app=com.blobstudio.berlinpublic
mkdir -p "$out"
for i in 1 2 3; do
  xcrun simctl terminate "$UDID" "$app" 2>/dev/null
  while pgrep -x BerlinPublic >/dev/null; do sleep 0.2; done
  (
    until pid=$(pgrep -x BerlinPublic); do sleep 0.1; done
    date -u +"%H:%M:%S recording $i, process $pid"
    sudo sample "$pid" 90 50 -mayDie -file "$out/stacks-$i.txt" >/dev/null
  ) &
  recorder=$!
  maestro --device "$UDID" test --test-output-dir "$out/flow-$i" .maestro/first-map.yml || echo "Flow $i failed"
  # The recording ends with the app and then writes its file.
  xcrun simctl terminate "$UDID" "$app" 2>/dev/null
  wait "$recorder"
done
sudo chown -R "$USER" "$out"
