#!/bin/bash
# Usage: ios-review-flow.sh <output dir> <flow file> [Maestro options]
# Runs one Maestro flow on the simulator $UDID.
# The iOS 26 simulator sometimes registers a test tap twice and loses the lift, so no app can react to it.
# It then logs a finger that is still touching when the tap ends. Only such a run is repeated.
# A button that does nothing leaves no such line, so it still fails the check.
output=$1 flow=$2
shift 2
for run in 1 2 3; do
  maestro --device "$UDID" test "$@" --test-output-dir "$output/run-$run" "$flow" && exit 0
  grep -rh --include=device-simulator.log 'cancel -- digitizer did disappear.*; touching;' "$output/run-$run" || exit 1
  echo "::warning::The simulator lost a tap in $flow (run $run)"
done
exit 1
