/* Maintenance commands (npm run manage -- <command>):
  secret                      print a new random SECRET_KEY / INVENTORY_API_KEY
  hash-password               ask for the admin password, print ADMIN_PASSWORD_HASH
  deliver                     send due emails / webhooks (run from cron every 5 minutes)
  import-inventory FILE.csv   load availability from a CSV (unit_id, status, price)
  export-inventory            print availability as CSV
  purge                       erase requests older than RETENTION_DAYS and old throttle records
  status                      counts, delivery backlog */
import fs from 'node:fs';
import os from 'node:os';
import readline from 'node:readline';
import * as I from './inventory.js';
import * as N from './notify.js';
import * as S from './security.js';
import { ConfigError, loadConfig, loadEnvFile } from './config.js';
import { iso, nowUtc, openStore } from './db.js';

const USAGE = fs.readFileSync(new URL(import.meta.url), 'utf8').match(/\/\* Maintenance commands[\s\S]*?\*\//)[0].replace(/^\/\* |\*\/$/g, '');

/** a line from the keyboard (typed characters hidden), or the first line of piped input; the prompt goes to stderr so stdout
    carries only the result (HASH=$(npm run -s manage -- hash-password) works) */
function ask(q, hidden) {
  const tty = !!process.stdin.isTTY;
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stderr, terminal: tty });
    if (hidden && tty) rl._writeToOutput = s => { if (s.includes(q)) process.stderr.write(q); };
    if (!tty) { rl.once('line', a => { resolve(a); rl.close(); }); rl.once('close', () => resolve('')); return; }
    rl.question(q, a => { rl.close(); if (hidden) process.stderr.write('\n'); resolve(a); });
  });
}

async function main(argv) {
  const cmd = argv[0];
  if (!cmd || cmd === '-h' || cmd === '--help') { console.log(USAGE); return 0; }
  if (cmd === 'secret') { console.log(S.token(36)); return 0; }
  if (cmd === 'hash-password') {
    const pw = await ask('New admin password (12+ characters): ', true);
    if (pw.length < 12) { console.error('too short: use at least 12 characters'); return 2; }
    if (process.stdin.isTTY && (await ask('Again: ', true)) !== pw) { console.error('the two entries differ'); return 2; }
    console.log(await S.hashPassword(pw)); return 0;
  }
  loadEnvFile();
  let cfg;
  try { cfg = loadConfig(process.env); } catch (e) { if (e instanceof ConfigError) { console.error('configuration: ' + e.message); return 2; } throw e; }
  const db = openStore(cfg.dbPath);
  if (cmd === 'deliver') { const { sent, failed } = await N.deliverDue(db, cfg, 500); console.log(`sent ${sent}, failed ${failed}`); return failed ? 1 : 0; }
  if (cmd === 'import-inventory') {
    if (!argv[1]) { console.error('usage: import-inventory FILE.csv'); return 2; }
    let ch;
    try { ch = I.parseCsv(fs.readFileSync(argv[1], 'utf8')); }
    catch (e) { if (!(e instanceof I.InventoryError)) throw e; console.error('nothing imported:'); for (const p of e.problems) console.error('  ' + p); return 1; }
    const n = db.tx(c => I.apply(c, ch, os.userInfo().username, 'command line'));
    console.log(`${ch.size} rows read, ${n} units changed`); return 0;
  }
  if (cmd === 'export-inventory') { process.stdout.write(I.exportCsv(db)); return 0; }
  if (cmd === 'purge') {
    const cut = iso(new Date(nowUtc().getTime() - cfg.retentionDays * 86400000));
    const n = db.tx(c => { const r = c.prepare('DELETE FROM enquiries WHERE created_at < ?').run(cut).changes; S.pruneHits(c);
      c.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now() / 1000); return r; });
    console.log(`erased ${n} requests older than ${cfg.retentionDays} days`); return 0;
  }
  if (cmd === 'status') {
    for (const [q, label] of [["SELECT COUNT(*) AS n FROM enquiries WHERE status != 'spam'", 'requests'], ["SELECT COUNT(*) AS n FROM enquiries WHERE status = 'spam'", 'held as automated'],
      ['SELECT COUNT(*) AS n FROM outbox WHERE done_at IS NULL', 'deliveries pending'], ["SELECT COUNT(*) AS n FROM outbox WHERE done_at = 'FAILED'", 'deliveries failed'],
      ['SELECT COUNT(*) AS n FROM inventory', 'units with a status']]) console.log(String(db.prepare(q).get().n).padStart(6) + '  ' + label);
    return 0;
  }
  console.error('unknown command: ' + cmd); return 2;
}

main(process.argv.slice(2)).then(code => process.exit(code), err => { console.error(err); process.exit(1); });
