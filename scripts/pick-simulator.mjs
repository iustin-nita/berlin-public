// Prints the UDID of an available simulator: node scripts/pick-simulator.mjs iPhone|iPad
import { execFileSync } from 'node:child_process';

const family = process.argv[2] ?? 'iPhone';
const list = (kind) => JSON.parse(execFileSync('xcrun', ['simctl', 'list', kind, 'available', '-j'], { encoding: 'utf8' }));
const version = (runtime) => (runtime.match(/iOS-(\d+)-(\d+)/) ?? [0, 0, 0]).slice(1).map(Number);

const candidates = Object.entries(list('devices').devices)
  .filter(([runtime]) => /SimRuntime\.iOS-/.test(runtime))
  .sort(([a], [b]) => version(b)[0] - version(a)[0] || version(b)[1] - version(a)[1])
  .flatMap(([runtime, devices]) => devices.filter((d) => d.name.startsWith(family)).map((d) => ({ ...d, runtime })));

const pick = candidates.find((d) => /Pro/.test(d.name)) ?? candidates[0];
if (!pick) {
  console.error(`No available ${family} simulator`);
  process.exit(1);
}
console.error(`${pick.name} on ${pick.runtime.split('.').pop()}`);
console.log(pick.udid);
