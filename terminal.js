/* Ping's Terminal: a pretend Linux computer, and twelve missions that teach real commands on it.
   Nothing here touches the player's device or any network. Files are plain objects that live until the
   screen closes, and only finished missions are saved, in Q.field.cases next to the mysteries.
   Loaded after story.js and before quest.js. Commands should behave like GNU/Linux or say they can't:
   scripts/check-terminal.js compares many of them with the real ones. */
const TERM_USER = 'guest', TERM_HOME = '/home/guest', TERM_MAX = 60000;

/* ---- Files. A folder has kids (a Map, so any name is safe); a file has text. ---- */
const termF = (text, mode = 0o644, owner = TERM_USER) => ({ text, mode, owner });
const termDir = (tree = {}, owner = TERM_USER, mode = 0o755) => ({ kids:new Map(Object.entries(tree).map(([k, v]) => [k, typeof v === 'string' ? termF(v, 0o644, owner) : v.kids || 'text' in v && 'mode' in v ? v : termDir(v, owner)])), mode, owner });
const termCopy = n => n.kids ? { kids:new Map([...n.kids].map(([k, v]) => [k, termCopy(v)])), mode:n.mode, owner:TERM_USER } : termF(n.text, n.mode);
const termCan = (n, bit) => !!((n.owner === TERM_USER ? n.mode >> 6 : n.mode) & bit);
const termBytes = s => new TextEncoder().encode(s), termSize = n => n.kids ? 4096 : termBytes(n.text).length;
const termModeText = n => (n.kids ? 'd' : '-') + [6, 3, 0].map(s => ['r', 'w', 'x'].map((c, i) => n.mode >> s & (4 >> i) ? c : '-').join('')).join('');
const termLines = s => { const l = s.split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
const termOrder = (a, b) => a < b ? -1 : a > b ? 1 : 0;

/* SHA-256, written out because the browser's own version can't answer right away. */
function termSha(text){
  const b = termBytes(text), n = b.length, m = new Uint8Array((n + 9 + 63 >> 6) << 6), v = new DataView(m.buffer), K = [], H = [], w = new Uint32Array(64), rot = (x, k) => x >>> k | x << 32 - k, frac = x => (x - Math.floor(x)) * 4294967296 | 0;
  for (let p = 2; K.length < 64; p++){ let prime = true; for (let d = 2; d * d <= p; d++) if (p % d === 0) prime = false; if (prime){ if (H.length < 8) H.push(frac(Math.sqrt(p))); K.push(frac(Math.cbrt(p))); } }
  m.set(b); m[n] = 128; v.setUint32(m.length - 4, n * 8);
  for (let at = 0; at < m.length; at += 64){
    for (let i = 0; i < 64; i++) w[i] = i < 16 ? v.getUint32(at + i * 4) : w[i - 16] + (rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 7] + (rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ w[i - 2] >>> 10);
    let [a, c, d, e, f, g, h, j] = H;
    for (let i = 0; i < 64; i++){ const t = j + (rot(f, 6) ^ rot(f, 11) ^ rot(f, 25)) + (f & g ^ ~f & h) + K[i] + w[i] | 0, u = (rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + (a & c ^ a & d ^ c & d) | 0; j = h; h = g; g = f; f = e + t | 0; e = d; d = c; c = a; a = t + u | 0; }
    [a, c, d, e, f, g, h, j].forEach((x, i) => { H[i] = H[i] + x | 0; });
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
const termTo64 = s => btoa(String.fromCharCode(...termBytes(s))), termFrom64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

/* ---- The computer ---- */
const termPath = (sh, p) => { const out = []; (p[0] === '/' ? p : sh.cwd + '/' + p).split('/').forEach(x => { if (x === '..') out.pop(); else if (x && x !== '.') out.push(x); }); return '/' + out.join('/'); };
/* The file at a path, or a string saying why not. */
function termAt(sh, p){
  let n = sh.root; const full = p[0] === '/' ? p : sh.cwd + '/' + p, trail = [];
  for (const x of full.split('/')){
    if (!x || x === '.') continue; if (!n.kids) return 'Not a directory'; if (!termCan(n, 1)) return 'Permission denied';
    if (x === '..'){ n = trail.pop() || sh.root; continue; }
    if (!n.kids.has(x)) return 'No such file or directory'; trail.push(n); n = n.kids.get(x);
  }
  return p.endsWith('/') && !n.kids ? 'Not a directory' : n;
}
const termBase = p => p.replace(/\/+$/, '').split('/').pop() || '/', termUp = full => full.slice(0, full.lastIndexOf('/')) || '/';
/* Put a file or folder at a path. Returns '' or the problem. */
function termPut(sh, p, node, append){
  const full = termPath(sh, p), dir = termAt(sh, termUp(full)), name = termBase(full), old = typeof dir === 'string' ? null : dir.kids && dir.kids.get(name);
  if (typeof dir === 'string') return dir; if (!dir.kids) return 'Not a directory';
  if (old && !node.kids){
    if (old.kids) return 'Is a directory'; if (!termCan(old, 2)) return 'Permission denied';
    const text = append ? old.text + node.text : node.text; if (text.length > TERM_MAX) return 'No space left on device'; old.text = text; return '';
  }
  if (!termCan(dir, 2)) return 'Permission denied'; if (name.length > 100) return 'File name too long'; if (dir.kids.size > 200) return 'No space left on device'; dir.kids.set(name, node); return '';
}
/* Read files, or whatever came through the pipe. */
function termRead(sh, io, cmd, files){
  if (!files.length) return io.in === null ? (io.err(`${cmd}: this one needs a file name, like: ${cmd} notes.txt`), []) : [{ name:'-', text:io.in }];
  return files.flatMap(f => { if (f === '-') return [{ name:f, text:io.in || '' }]; const n = termAt(sh, f), why = typeof n === 'string' ? n : n.kids ? 'Is a directory' : termCan(n, 4) ? '' : 'Permission denied'; if (!why) return [{ name:f, text:n.text }];
    io.err(cmd === 'head' || cmd === 'tail' ? n.kids ? `${cmd}: error reading '${f}': ${why}` : `${cmd}: cannot open '${f}' for reading: ${why}` : cmd === 'sort' ? n.kids ? `sort: read failed: ${f}: ${why}` : `sort: cannot read: ${f}: ${why}` : `${cmd}: ${f}: ${why}`); return []; });
}
/* Split options from the rest. flags take no value, valued ones do. Long names are turned into short ones first. */
const TERM_LONG = { all:'a', recursive:'r', 'ignore-case':'i', 'line-number':'n', 'invert-match':'v', count:'c', numeric:'n', 'numeric-sort':'n', reverse:'r', unique:'u', lines:'l', words:'w', bytes:'c', decode:'d', check:'c', parents:'p', force:'f' };
function termOpts(io, cmd, args, flags, valued = ''){
  const o = {}, rest = []; let plain = false;
  for (let i = 0; i < args.length; i++){
    let a = args[i]; if (plain || a[0] !== '-' || a === '-'){ rest.push(a); continue; } if (a === '--'){ plain = true; continue; }
    if (a.startsWith('--')){ const s = TERM_LONG[a.slice(2)]; if (!s || !(flags + valued).includes(s)){ io.err(`${cmd}: unrecognized option '${a}'`); return null; } a = '-' + s; }
    if (/^-\d+$/.test(a) && valued.includes('n')){ o.n = a.slice(1); continue; }
    for (let j = 1; j < a.length; j++){
      if (flags.includes(a[j])) o[a[j]] = 1;
      else if (valued.includes(a[j])){ const v = a.slice(j + 1) || args[++i]; if (v === undefined){ io.err(`${cmd}: option requires an argument -- '${a[j]}'`); return null; } o[a[j]] = v; break; }
      else { io.err(`${cmd}: this little terminal doesn’t know the option -${a[j]}`); return null; }
    }
  }
  return { o, rest };
}
/* Turn a grep pattern into a JavaScript one. Plain grep treats + ? | ( ) { } as ordinary characters; -E doesn't. */
function termPattern(p, o){
  let s = ''; if (o.F) s = p.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
  else for (let i = 0; i < p.length; i++){
    const c = p[i], d = p[i + 1];
    if (c === '['){ let j = i + 1; if (p[j] === '^') j++; if (p[j] === ']') j++; while (j < p.length && p[j] !== ']') j++; if (j >= p.length) throw Error('Unmatched [, [^, [:, [., or [='); s += p.slice(i, j + 1).replace(/\\/g, '\\\\').replace(/^\[(\^?)\]/, '[$1\\]'); i = j; }
    else if (c === '\\' && d){ i++; s += !o.E && '+?|(){}'.includes(d) ? d : /[wWsSbB]/.test(d) ? '\\' + d : d.replace(/[^\w\s]/, '\\$&'); }
    else s += !o.E && '+?|(){}'.includes(c) || c === '*' && !s ? '\\' + c : c;
  }
  return new RegExp(o.w ? `(?<!\\w)(?:${s})(?!\\w)` : s, 'g' + (o.i ? 'i' : ''));
}
const termNum = s => parseFloat((s.match(/^\s*(-?\d*\.?\d+)/) || [0, 0])[1]);
const termGlobRe = s => new RegExp('^' + [...s].map(c => c === '*' ? '[^]*' : c === '?' ? '[^]' : c.replace(/[\\^$.+()[\]{}|/]/g, '\\$&')).join('') + '$');
function termChmod(mode, spec, isDir){
  if (/^[0-7]{1,4}$/.test(spec)) return parseInt(spec, 8) & 0o777;
  for (const part of spec.split(',')){
    const m = part.match(/^([ugoa]*)([+=-])([rwxX]*)$/); if (!m) return -1; const who = !m[1] || m[1].includes('a') ? 'ugo' : m[1], bits = (m[3].includes('r') ? 4 : 0) | (m[3].includes('w') ? 2 : 0) | (m[3].includes('x') || m[3].includes('X') && (isDir || mode & 0o111) ? 1 : 0);
    [['u', 6], ['g', 3], ['o', 0]].forEach(([w, s]) => { if (!who.includes(w)) return; if (m[2] === '=') mode &= ~(7 << s); mode = m[2] === '-' ? mode & ~(bits << s) : mode | bits << s; });
  }
  return mode;
}

/* What each command is for (help and man), and what it does. */
const TERM_HELP = {
  ls:['ls [folder]', 'List files. ls -a shows hidden ones, ls -l shows details.'], cd:['cd folder', 'Go into a folder. cd .. goes back up, and cd alone goes home.'], pwd:['pwd', 'Show which folder you’re in.'], cat:['cat file', 'Show what’s inside a file.'],
  head:['head -n 5 file', 'Show the first lines of a file.'], tail:['tail -n 5 file', 'Show the last lines, where the newest log entries are.'], grep:['grep word file', 'Show only the lines with a word in them. -i ignores capitals, -c counts, -v flips it, -r searches folders.'],
  find:['find . -name "*.txt"', 'Look through every folder for a file name.'], wc:['wc -l file', 'Count lines.'], sort:['sort file', 'Put lines in order. -n sorts by number, -r reverses.'], uniq:['uniq -c', 'Fold repeated neighbors into one line. -c counts them. Sort first.'], cut:['cut -d " " -f 1 file', 'Keep one column. -d says what separates them.'],
  mkdir:['mkdir name', 'Make a folder.'], touch:['touch file', 'Make an empty file.'], cp:['cp from to', 'Copy a file. -r copies a folder.'], mv:['mv from to', 'Move or rename.'], rm:['rm file', 'Delete for good. There’s no trash can. -r deletes a folder.'], echo:['echo hi > file', 'Print words. > saves them to a file, and >> adds to the end.'],
  chmod:['chmod 600 file', 'Change who can read, write or run a file.'], sha256sum:['sha256sum file', 'Get a file’s fingerprint. -c list.txt checks files against a list.'], base64:['base64 -d file', 'Decode Base64. Without -d, encode.'], ps:['ps aux', 'List the programs that are running.'], kill:['kill 123', 'Stop a program by its number (PID).'],
  whoami:['whoami', 'Show your user name.'], id:['id', 'Show your user and groups.'], date:['date', 'Show the date and time.'], history:['history', 'Show what you typed.'], clear:['clear', 'Wipe the screen.'], man:['man ls', 'Explain a command.'], help:['help', 'Show this list.'], answer:['answer word', 'Tell Ping what you found. Only in this game.'],
};
const termHelp = k => Object.prototype.hasOwnProperty.call(TERM_HELP, k) && TERM_HELP[k];
const TERM_ELSEWHERE = 'less more nano vim vi emacs sed awk tr tee tree file strings diff du df top htop pkill killall chown ln tar gzip gunzip unzip zip xxd hexdump od rev stat printf test which type alias export env source bash sh python python3 perl git make seq xargs rmdir hostname uname uptime w who last su passwd systemctl journalctl crontab md5sum sha1sum sleep'.split(' ');
const TERM_NETWORK = 'curl wget ssh scp telnet nc netcat nmap dig nslookup host whois ip ifconfig ss netstat traceroute tcpdump ftp apt brew'.split(' ');
const TERM_CMDS = {
  help(sh, a, io){ io.out('Commands you can use here:\n' + Object.keys(TERM_HELP).reduce((s, k) => s + ((s.length - s.lastIndexOf('\n')) + k.length > 36 ? '\n' : '') + k + '  ', '') + '\n\nTry “man ls” to learn about one.\n'); },
  man(sh, a, io){ const h = termHelp(a[0]); if (!a.length) io.err('What manual page do you want?\nTry: man ls'); else if (h) io.out(`${a[0]}\n  ${h[1]}\n  Example: ${h[0]}\n`); else io.err(`No manual entry for ${a[0]}`); },
  pwd(sh, a, io){ io.out(sh.cwd + '\n'); }, whoami(sh, a, io){ io.out(TERM_USER + '\n'); }, id(sh, a, io){ io.out(`uid=1001(${TERM_USER}) gid=1001(${TERM_USER}) groups=1001(${TERM_USER})\n`); }, date(sh, a, io){ io.out(new Date().toString().replace(/ GMT.*/, '') + '\n'); },
  clear(sh, a, io){ io.clear = true; }, history(sh, a, io){ io.out(sh.past.map((l, i) => `${String(i + 1).padStart(5)}  ${l}\n`).join('')); },
  echo(sh, a, io){ const n = a[0] === '-n'; io.out(a.slice(n ? 1 : 0).join(' ') + (n ? '' : '\n')); },
  cd(sh, a, io){ if (a.length > 1) return io.err('cd: too many arguments'); const to = !a[0] ? TERM_HOME : a[0] === '-' ? sh.was : a[0], n = termAt(sh, to), why = typeof n === 'string' ? n : !n.kids ? 'Not a directory' : termCan(n, 1) ? '' : 'Permission denied'; if (why) return io.err(`cd: ${to}: ${why}`); const was = sh.cwd; sh.cwd = termPath(sh, to); sh.was = was; if (a[0] === '-') io.out(sh.cwd + '\n'); },
  ls(sh, a, io){
    const p = termOpts(io, 'ls', a, 'alAh1rRtF'); if (!p) return; if (p.o.R || p.o.t) return io.err('ls: -R and -t aren’t in this little terminal. Try find to look through folders.');
    const show = list => { if (p.o.r) list.reverse(); if (!p.o.l) return list.length ? list.map(([k, n]) => k + (p.o.F && n.kids ? '/' : '')).join(p.o['1'] || !io.screen ? '\n' : '  ') + '\n' : ''; const wide = Math.max(1, ...list.map(([, n]) => String(termSize(n)).length)), who = Math.max(1, ...list.map(([, n]) => n.owner.length)); return list.map(([k, n]) => `${termModeText(n)} ${n.owner.padEnd(who)} ${String(termSize(n)).padStart(wide)} ${k}\n`).join(''); };
    const files = [], dirs = [], many = p.rest.length > 1; (p.rest.length ? p.rest : ['.']).slice().sort(termOrder).forEach(f => { const n = termAt(sh, f); if (typeof n === 'string') return io.err(`ls: cannot access '${f}': ${n}`); (n.kids ? dirs : files).push([f, n]); });
    if (files.length) io.out(show(files)); dirs.forEach(([f, n], i) => { if (!termCan(n, 4)) return io.err(`ls: cannot open directory '${f}': Permission denied`); const kids = [...n.kids].filter(([k]) => p.o.a || p.o.A || k[0] !== '.'); if (p.o.a) kids.push(['.', n], ['..', typeof termAt(sh, f + '/..') === 'string' ? n : termAt(sh, f + '/..')]); io.out((many ? (i || files.length ? '\n' : '') + f + ':\n' : '') + show(kids.sort((x, y) => termOrder(x[0], y[0])))); });
  },
  cat(sh, a, io){ const p = termOpts(io, 'cat', a, 'n'); if (!p) return; let i = 0; termRead(sh, io, 'cat', p.rest).forEach(f => io.out(p.o.n ? termLines(f.text).map(l => `${String(++i).padStart(6)}\t${l}\n`).join('') : f.text)); },
  head(sh, a, io, tail){
    const cmd = tail ? 'tail' : 'head', p = termOpts(io, cmd, a, 'q', 'n'); if (!p) return; const raw = p.o.n === undefined ? '10' : p.o.n; if (!/^[+-]?\d+$/.test(raw)) return io.err(`${cmd}: invalid number of lines: '${raw}'`);
    const k = Math.abs(raw), got = termRead(sh, io, cmd, p.rest); got.forEach((f, i) => { const l = f.text.match(/[^\n]*\n|[^\n]+$/g) || []; if (p.rest.length > 1 && !p.o.q) io.out(`${i ? '\n' : ''}==> ${f.name} <==\n`); io.out((tail ? raw[0] === '+' ? l.slice(Math.max(0, k - 1)) : k ? l.slice(-k) : [] : raw[0] === '-' ? l.slice(0, Math.max(0, l.length - k)) : l.slice(0, k)).join('')); });
  },
  tail(sh, a, io){ TERM_CMDS.head(sh, a, io, true); },
  grep(sh, a, io){
    const p = termOpts(io, 'grep', a, 'incvrRlowEFhH', 'e'); if (!p) return; const pat = p.o.e === undefined ? p.rest.shift() : p.o.e; if (pat === undefined) return io.err('Usage: grep word file'); if (p.o.R) p.o.r = 1;
    let re; try { re = termPattern(pat, p.o); } catch(e){ return io.err('grep: that pattern isn’t complete'); }
    let list; if (p.o.r){ list = []; const walk = (n, name) => { if (typeof n === 'string') return io.err(`grep: ${name}: ${n}`); if (!n.kids){ if (termCan(n, 4)) list.push({ name, text:n.text }); else io.err(`grep: ${name}: Permission denied`); return; } if (!termCan(n, 5)) return io.err(`grep: ${name}: Permission denied`); [...n.kids.keys()].sort(termOrder).forEach(k => walk(n.kids.get(k), name ? name.replace(/\/$/, '') + '/' + k : k)); }; if (p.rest.length) p.rest.forEach(f => walk(termAt(sh, f), f)); else walk(termAt(sh, '.'), ''); } else list = termRead(sh, io, 'grep', p.rest);
    const named = p.o.H || !p.o.h && (p.o.r ? p.rest.length !== 1 || (termAt(sh, p.rest[0]) || {}).kids : p.rest.length > 1); let any = false;
    list.forEach(f => { let c = 0; const tag = named ? (f.name === '-' ? '(standard input)' : f.name) + ':' : '', put = []; termLines(f.text).forEach((l, i) => { const hits = [...l.matchAll(re)]; if (!!hits.length === !!p.o.v) return; c++; if (p.o.o){ if (!p.o.v) hits.filter(h => h[0]).forEach(h => put.push(tag + (p.o.n ? i + 1 + ':' : '') + h[0] + '\n')); } else put.push(tag + (p.o.n ? i + 1 + ':' : '') + l + '\n'); }); if (c) any = true; if (p.o.l){ if (c) io.out((f.name === '-' ? '(standard input)' : f.name) + '\n'); } else io.out(p.o.c ? tag + c + '\n' : put.join('')); });
    if (!any) io.code = io.code || 1;
  },
  find(sh, a, io){
    const from = []; while (a.length && a[0][0] !== '-') from.push(a.shift()); let test = () => true;
    while (a.length){ const k = a.shift(), v = a.shift(), was = test; if (!['-name', '-iname', '-type'].includes(k)) return io.err(k === '-exec' || k === '-delete' ? `find: ${k} is real, but it’s switched off here` : `find: unknown predicate '${k}'`); if (v === undefined) return io.err(`find: missing argument to '${k}'`); if (k === '-type'){ if (!/^[fd]$/.test(v)) return io.err(`find: Unknown argument to -type: ${v}`); test = (n, b) => was(n, b) && !!n.kids === (v === 'd'); } else { const low = k === '-iname', re = termGlobRe(low ? v.toLowerCase() : v); test = (n, b) => was(n, b) && re.test(low ? b.toLowerCase() : b); } }
    const walk = (n, name) => { if (test(n, termBase(name))) io.out(name + '\n'); if (!n.kids) return; if (!termCan(n, 5)) return io.err(`find: '${name}': Permission denied`); [...n.kids.keys()].sort(termOrder).forEach(k => walk(n.kids.get(k), name.replace(/\/$/, '') + '/' + k)); };
    (from.length ? from : ['.']).forEach(f => { const n = termAt(sh, f); if (typeof n === 'string') io.err(`find: '${f}': ${n}`); else walk(n, f); });
  },
  wc(sh, a, io){ const p = termOpts(io, 'wc', a, 'lwc'); if (!p) return; const all = !p.o.l && !p.o.w && !p.o.c, rows = termRead(sh, io, 'wc', p.rest).map(f => [[p.o.l || all ? (f.text.match(/\n/g) || []).length : -1, p.o.w || all ? (f.text.match(/\S+/g) || []).length : -1, p.o.c || all ? termBytes(f.text).length : -1].filter(x => x >= 0), f.name === '-' ? '' : ' ' + f.name]); if (rows.length > 1) rows.push([rows[0][0].map((_, i) => rows.reduce((n, r) => n + r[0][i], 0)), ' total']); const w = rows.length === 1 && rows[0][0].length === 1 ? 1 : p.rest.length ? Math.max(1, ...rows.flatMap(r => r[0]).map(x => String(x).length)) : 7; rows.forEach(r => io.out(r[0].map(x => String(x).padStart(w)).join(' ') + r[1] + '\n')); },
  sort(sh, a, io){ const p = termOpts(io, 'sort', a, 'nruf', 'k'); if (!p) return; const at = p.o.k ? parseInt(p.o.k, 10) : 0; if (p.o.k && !(at > 0)) return io.err(`sort: invalid number at field start: invalid count at start of '${p.o.k}'`); const key = l => { if (!at) return p.o.f ? l.toUpperCase() : l; const s = (l.match(/\s*\S+/g) || []).slice(at - 1).join(''); return p.o.f ? s.toUpperCase() : s; }, cmp = (x, y) => p.o.n ? termNum(key(x)) - termNum(key(y)) : termOrder(key(x), key(y)); let l = termRead(sh, io, 'sort', p.rest).flatMap(f => termLines(f.text)).sort((x, y) => (cmp(x, y) || (p.o.u ? 0 : termOrder(x, y))) * (p.o.r ? -1 : 1)); if (p.o.u) l = l.filter((x, i) => !i || cmp(l[i - 1], x)); if (l.length) io.out(l.join('\n') + '\n'); },
  uniq(sh, a, io){ const p = termOpts(io, 'uniq', a, 'cdui'); if (!p) return; const runs = []; termRead(sh, io, 'uniq', p.rest.slice(0, 1)).forEach(f => termLines(f.text).forEach(l => { const r = runs[runs.length - 1]; if (r && (p.o.i ? r[0].toLowerCase() === l.toLowerCase() : r[0] === l)) r[1]++; else runs.push([l, 1]); })); runs.filter(r => (!p.o.d || r[1] > 1) && (!p.o.u || r[1] === 1)).forEach(r => io.out((p.o.c ? String(r[1]).padStart(7) + ' ' : '') + r[0] + '\n')); },
  cut(sh, a, io){ const p = termOpts(io, 'cut', a, 's', 'dfc'); if (!p) return; const what = p.o.f || p.o.c, d = p.o.d === undefined ? '\t' : p.o.d; if (!what) return io.err('cut: you must specify a list of bytes, characters, or fields'); if (d.length !== 1) return io.err('cut: the delimiter must be a single character'); if (!/^(\d+|\d+-\d*|-\d+)(,(\d+|\d+-\d*|-\d+))*$/.test(what)) return io.err(`cut: invalid field value '${what}'`); const want = i => what.split(',').some(r => { const [x, y] = r.split('-'); return y === undefined ? +x === i : i >= (+x || 1) && i <= (+y || Infinity); }); termRead(sh, io, 'cut', p.rest).forEach(f => termLines(f.text).forEach(l => { if (p.o.f && !l.includes(d)){ if (!p.o.s) io.out(l + '\n'); return; } io.out((p.o.f ? l.split(d) : [...l]).filter((_, i) => want(i + 1)).join(p.o.f ? d : '') + '\n'); })); },
  mkdir(sh, a, io){ const p = termOpts(io, 'mkdir', a, 'pv'); if (!p) return; if (!p.rest.length) return io.err('mkdir: missing operand'); p.rest.forEach(f => { const parts = p.o.p ? termPath(sh, f).split('/').slice(1).map((_, i, all) => '/' + all.slice(0, i + 1).join('/')) : [f]; for (const x of parts){ const n = termAt(sh, x); if (typeof n !== 'string'){ if (p.o.p && n.kids) continue; return io.err(`mkdir: cannot create directory '${f}': File exists`); } const why = termPut(sh, x, termDir()); if (why) return io.err(`mkdir: cannot create directory '${f}': ${why}`); } }); },
  touch(sh, a, io){ if (!a.length) return io.err('touch: missing file operand'); a.forEach(f => { if (typeof termAt(sh, f) !== 'string') return; const why = f.endsWith('/') ? 'No such file or directory' : termPut(sh, f, termF('')); if (why) io.err(`touch: cannot touch '${f}': ${why}`); }); },
  cp(sh, a, io, move){
    const cmd = move ? 'mv' : 'cp', p = termOpts(io, cmd, a, 'rRaipfv'); if (!p) return; const to = p.rest.pop(); if (to === undefined) return io.err(`${cmd}: missing file operand`); if (!p.rest.length) return io.err(`${cmd}: missing destination file operand after '${to}'`);
    const dest = termAt(sh, to), into = dest.kids; if (p.rest.length > 1 && !into) return io.err(`${cmd}: target '${to}'${typeof dest === 'string' ? '' : ' is'}: ${typeof dest === 'string' ? dest : 'not a directory'}`);
    p.rest.forEach(f => {
      const n = termAt(sh, f), full = termPath(sh, f), end = into ? to.replace(/\/+$/, '') + '/' + termBase(full) : to, there = termPath(sh, end); if (typeof n === 'string') return io.err(`${cmd}: cannot stat '${f}': ${n}`);
      if (!move && n.kids && !p.o.r && !p.o.R && !p.o.a) return io.err(`cp: -r not specified; omitting directory '${f}'`); if (there === full) return io.err(`${cmd}: '${f}' and '${end}' are the same file`); if (n.kids && (there + '/').startsWith(full + '/')) return io.err(move ? `mv: cannot move '${f}' to a subdirectory of itself, '${end}'` : `cp: cannot copy a directory, '${f}', into itself, '${end}'`);
      if (!move && !n.kids && !termCan(n, 4)) return io.err(`cp: cannot open '${f}' for reading: Permission denied`); const old = termAt(sh, end); if (n.kids && old.kids) return io.err(`${cmd}: '${end}' is already there`); if (n.kids && typeof old !== 'string') return io.err(`${cmd}: cannot overwrite non-directory '${end}' with directory '${f}'`); if (!n.kids && old.kids) return io.err(`${cmd}: cannot overwrite directory '${end}' with non-directory`);
      const home = termAt(sh, termUp(full)); if (move && !termCan(home, 2)) return io.err(`mv: cannot move '${f}' to '${end}': Permission denied`); if (!n.kids && end.endsWith('/')) return io.err(`${cmd}: cannot create regular file '${end}': Not a directory`);
      if (move && typeof old !== 'string') termAt(sh, termUp(there)).kids.delete(termBase(there)); const why = termPut(sh, end, move ? n : termCopy(n)); if (why) return io.err(move ? `mv: cannot move '${f}' to '${end}': ${why}` : `cp: cannot create regular file '${end}': ${why}`); if (move) home.kids.delete(termBase(full));
    });
  },
  mv(sh, a, io){ TERM_CMDS.cp(sh, a, io, true); },
  rm(sh, a, io){ const p = termOpts(io, 'rm', a, 'rRfiv'); if (!p) return; if (!p.rest.length){ if (!p.o.f) io.err('rm: missing operand'); return; } const deep = p.o.r || p.o.R; p.rest.forEach(f => { const full = termPath(sh, f), n = termAt(sh, f); if (/^\.\.?$/.test(termBase(f))) return io.err(`rm: refusing to remove '.' or '..' directory: skipping '${f}'`); if (full === '/') return io.err("rm: it is dangerous to operate recursively on '/'\nPing: Whoa! Never run a command like that because a stranger told you to."); if (typeof n === 'string'){ if (!p.o.f || n !== 'No such file or directory') io.err(`rm: cannot remove '${f}': ${n}`); return; } if (n.kids && !deep) return io.err(`rm: cannot remove '${f}': Is a directory`); const up = termAt(sh, termUp(full)); if (!termCan(up, 2) || full === TERM_HOME) return io.err(`rm: cannot remove '${f}': Permission denied`); up.kids.delete(termBase(full)); if (typeof termAt(sh, sh.cwd) === 'string'){ sh.cwd = TERM_HOME; io.err('Ping: You deleted the folder we were standing in! I carried you home.'); } }); },
  chmod(sh, a, io){ const deep = a[0] === '-R'; if (deep) a.shift(); const spec = a.shift(); if (!spec || !a.length) return io.err('chmod: missing operand\nTry: chmod 600 file'); a.forEach(f => { const n = termAt(sh, f); if (typeof n === 'string') return io.err(`chmod: cannot access '${f}': ${n}`); const go = x => { if (x.owner !== TERM_USER) return io.err(`chmod: changing permissions of '${f}': Operation not permitted`); const m = termChmod(x.mode, spec, !!x.kids); if (m < 0) return io.err(`chmod: invalid mode: '${spec}'`); x.mode = m; if (deep && x.kids) x.kids.forEach(go); }; go(n); }); },
  sha256sum(sh, a, io){
    const p = termOpts(io, 'sha256sum', a, 'c'); if (!p) return; const files = termRead(sh, io, 'sha256sum', p.rest); if (!p.o.c) return files.forEach(f => io.out(`${termSha(f.text)}  ${f.name}\n`));
    files.forEach(f => { let bad = 0, gone = 0, seen = 0; termLines(f.text).forEach(l => { const m = l.match(/^([0-9a-f]{64}) [ *](.+)$/i); if (!m) return; seen++; const n = termAt(sh, m[2]); if (typeof n === 'string' || n.kids || !termCan(n, 4)){ gone++; io.err(`sha256sum: ${m[2]}: ${typeof n === 'string' ? n : n.kids ? 'Is a directory' : 'Permission denied'}`); io.out(`${m[2]}: FAILED open or read\n`); return; } const same = termSha(n.text) === m[1].toLowerCase(); if (!same) bad++; io.out(`${m[2]}: ${same ? 'OK' : 'FAILED'}\n`); }); if (!seen) io.err(`sha256sum: ${f.name}: no properly formatted checksum lines found`); if (gone) io.err(`sha256sum: WARNING: ${gone} listed file${gone === 1 ? '' : 's'} could not be read`); if (bad) io.err(`sha256sum: WARNING: ${bad} computed checksum${bad === 1 ? '' : 's'} did NOT match`); });
  },
  base64(sh, a, io){ const p = termOpts(io, 'base64', a.map(x => x === '-D' ? '-d' : x), 'd', 'w'); if (!p) return; termRead(sh, io, 'base64', p.rest.slice(0, 1)).forEach(f => { if (!p.o.d){ const t = termTo64(f.text); return io.out(p.o.w === '0' ? t : (t.match(/.{1,76}/g) || []).join('\n') + (t ? '\n' : '')); } try { io.out(termFrom64(f.text)); } catch(e){ io.err('base64: invalid input'); } }); },
  ps(sh, a, io){ const all = /[aAex]/.test(a.join('')); if (!all) io.out('    PID CMD\n' + sh.procs.filter(x => x.pid === 402).concat([{ pid:sh.pid++, cmd:'ps' }]).map(x => `${String(x.pid).padStart(7)} ${x.cmd}\n`).join('')); else io.out('USER    PID COMMAND\n' + sh.procs.concat([{ user:TERM_USER, pid:sh.pid++, cmd:'ps ' + a.join(' ') }]).map(x => `${x.user.padEnd(6)} ${String(x.pid).padStart(4)} ${x.cmd}\n`).join('')); },
  kill(sh, a, io){ if (a[0] === '-l') return io.out('Two to know: 15 (TERM) asks nicely. 9 (KILL) doesn’t ask.\n'); if (/^-(\d+|[A-Z]+)$/.test(a[0] || '')){ if (!/^-(9|15|KILL|TERM|SIGKILL|SIGTERM)$/.test(a[0])) return io.err('kill: only 9 (KILL) and 15 (TERM) work here'); a.shift(); } if (!a.length) return io.err('kill: usage: kill PID'); a.forEach(x => { if (!/^\d+$/.test(x)) return io.err(`kill: ${x}: arguments must be process or job IDs`); const i = sh.procs.findIndex(q => q.pid === +x), q = sh.procs[i]; if (!q) return io.err(`kill: (${x}) - No such process`); if (q.user !== TERM_USER) return io.err(`kill: (${x}) - Operation not permitted`); if (q.pid === 402) return io.err('Ping: That’s the terminal you’re typing in! Let’s keep that one.'); sh.procs.splice(i, 1); if (q.oops) io.err('Ping: ' + q.oops); }); },
  answer(sh, a, io){ if (!a.length) return io.err('Type it after the word, like: answer catnip'); sh.said = a.join(' '); },
  meow(sh, a, io){ io.out('Purrr. You speak cat!\n'); }, ping(sh, a, io){ io.out(a.length ? 'Ping: I’m right here. No network needed.\n' : 'Ping: Yes? You called?\n'); },
  sudo(sh, a, io){ io.err(`${TERM_USER} is not in the sudoers file.\nPing: That means no. On this computer, the cat is the boss.`); }, exit(sh, a, io){ io.err('Ping: Leaving so soon? Use the buttons below.'); },
};
TERM_CMDS.logout = TERM_CMDS.exit; const TERM_ALIAS = { ll:['ls', '-l'], egrep:['grep', '-E'], fgrep:['grep', '-F'], dir:['ls'] };

/* Phone keyboards swap in curly quotes and long dashes, which no shell understands. */
const termTidy = s => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/—/g, '--').replace(/–/g, '-').replace(/\u00a0/g, ' ');
/* Cut a line into words and operators. Each word is a list of [character, is it a live wildcard]. */
function termWords(sh, line){
  const out = []; let w = null, q = ''; const add = (c, live) => { (w = w || []).push([c, live]); };
  for (let i = 0; i < line.length; i++){
    const c = line[i], v = c === '$' && q !== "'" && line.slice(i).match(/^\$(HOME|USER|PWD)\b/);
    if (v){ [...{ HOME:TERM_HOME, USER:TERM_USER, PWD:sh.cwd }[v[1]]].forEach(x => add(x, false)); i += v[0].length - 1; }
    else if ((c === '`' || line.startsWith('$(', i)) && q !== "'") return { problem:'This little terminal can’t run a command inside another one.' };
    else if (q){ if (c === q) q = ''; else if (c === '\\' && q === '"' && /["\\$`]/.test(line[i + 1] || '')) add(line[++i], false); else add(c, false); }
    else if (c === "'" || c === '"'){ q = c; w = w || []; } else if (c === '\\'){ if (i + 1 < line.length) add(line[++i], false); }
    else if (/\s/.test(c)){ if (w) out.push(w); w = null; } else if (c === '#' && !w) break;
    else if (/^(2>\s*\/dev\/null|2>&1)(?=[\s|;&]|$)/.test(line.slice(i)) && !w){ const m = line.slice(i).match(/^(2>\s*\/dev\/null|2>&1)/)[0]; out.push({ op:m[2] === '&' ? '2>&1' : '2>' }); i += m.length - 1; }
    else if ('|>;&<'.includes(c)){ if (w) out.push(w); w = null; const two = line.slice(i, i + 2), op = ['>>', '&&', '||'].includes(two) ? two : c; if (['||', '&', '<'].includes(op)) return { problem:`This little terminal doesn’t have “${op}”.` }; out.push({ op }); i += op.length - 1; }
    else if (c === '~' && !w && /^(\/|\s|$)/.test(line.slice(i + 1))) [...TERM_HOME].forEach(x => add(x, false));
    else add(c, c === '*' || c === '?');
  }
  if (q) return { problem:`You opened a quote with ${q} but didn’t close it.` }; if (w) out.push(w); return { words:out };
}
/* Fill in * and ? from the files that are there. With no match, the word stays as typed, like a real shell. */
function termGlob(sh, w){
  const text = w.map(c => c[0]).join(''); if (!w.some(c => c[1])) return [text]; const parts = [[]]; w.forEach(c => { if (c[0] === '/') parts.push([]); else parts[parts.length - 1].push(c); }); let found = [''];
  parts.forEach((part, i) => { const end = i < parts.length - 1 ? '/' : '', plain = part.map(c => c[0]).join(''); if (!part.some(c => c[1])){ found = found.map(f => f + plain + end); return; } const re = new RegExp('^' + part.map(c => c[1] ? c[0] === '*' ? '.*' : '.' : c[0].replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('') + '$'); found = found.flatMap(f => { const n = termAt(sh, f || '.'); return n.kids && termCan(n, 4) ? [...n.kids.keys()].filter(k => re.test(k) && (k[0] !== '.' || plain[0] === '.')).sort(termOrder).map(k => f + k + end) : []; }); });
  found = found.filter(f => typeof termAt(sh, f) !== 'string'); return found.length ? found : [text];
}
function termUnknown(name){
  const low = name.toLowerCase(); if (low !== name && (TERM_CMDS[low] || TERM_ALIAS[low])) return `${name}: command not found\nPing: Capitals matter here. Try: ${low}`;
  if (TERM_ELSEWHERE.includes(name)) return `${name}: that’s a real command, but it isn’t in this little terminal.\nType help to see what is.`;
  if (TERM_NETWORK.includes(name)) return `${name}: that’s a real command, but this pretend computer isn’t connected to anything.`;
  return `${name}: command not found`;
}
const termHas = name => Object.prototype.hasOwnProperty.call(TERM_CMDS, name) || Object.prototype.hasOwnProperty.call(TERM_ALIAS, name);
/* Run a whole line. Returns the text for the screen, and whether to wipe it first. */
function termRun(sh, raw){
  const line = termTidy(String(raw)).trim().slice(0, 500); sh.said = ''; sh.lost = ''; if (!line) return { text:'' }; sh.past.push(line); if (sh.past.length > 200) sh.past.shift();
  const cut = termWords(sh, line); if (cut.problem) return { text:cut.problem + '\n' }; let shown = '', wipe = false, ok = true, skip = false;
  /* Group into commands: jobs split by ; and &&, each a list of piped steps. */
  const jobs = [{ steps:[[]] }]; for (const w of cut.words){ const j = jobs[jobs.length - 1]; if (w.op === ';' || w.op === '&&') jobs.push({ steps:[[]], and:w.op === '&&' }); else if (w.op === '|') j.steps.push([]); else j.steps[j.steps.length - 1].push(w); }
  if (jobs.length > 1 && !jobs[jobs.length - 1].steps[0].length && !jobs[jobs.length - 1].and) jobs.pop();
  if (jobs.some(j => j.steps.some(s => !s.some(w => !w.op)))) return { text:'That line isn’t finished. Something is missing next to a symbol.\n' };
  for (const j of jobs){
    skip = j.and && !ok; if (skip) continue; let pipe = null;
    j.steps.forEach((step, i) => {
      const last = i === j.steps.length - 1, args = []; let file = null, more = false, hush = false, both = false, wrong = '';
      for (let k = 0; k < step.length; k++){ const w = step[k]; if (!w.op){ args.push(...termGlob(sh, w)); continue; } if (w.op === '2>'){ hush = true; continue; } if (w.op === '2>&1'){ both = true; continue; } const to = step[++k]; if (!to || to.op){ wrong = 'Tell me which file to save it in, like: echo hi > note.txt'; break; } file = termGlob(sh, to)[0]; more = w.op === '>>'; }
      let out = ''; const io = { in:pipe, code:0, clear:false, screen:last && file === null, out:s => { if (out.length > TERM_MAX * 2) return; out += s; if (io.screen) shown += s; }, err:s => { io.code = io.code || 1; if (both && !io.screen) out += s + '\n'; else if (!hush) shown += s + '\n'; } };
      if (wrong) io.err(wrong); else {
        if (file !== null && file !== '/dev/null'){ const why = termPut(sh, file, termF(''), more); if (why){ io.err(`${file}: ${why}`); pipe = ''; ok = false; return; } }
        let name = args.shift(); if (Object.prototype.hasOwnProperty.call(TERM_ALIAS, name)){ const [n, ...pre] = TERM_ALIAS[name]; name = n; args.unshift(...pre); }
        if (name === undefined) { /* only a redirect: the empty file is made */ } else if (args[0] === '--help' && termHelp(name)) TERM_CMDS.man(sh, [name], io); else if (termHas(name)) TERM_CMDS[name](sh, args, io); else { io.err(termUnknown(name)); if (!TERM_ELSEWHERE.includes(name) && !TERM_NETWORK.includes(name)) sh.lost = line; }
        if (file !== null && file !== '/dev/null' && out){ const why = termPut(sh, file, termF(out), true); if (why) io.err(`${file}: ${why}`); }
      }
      if (io.clear && last){ wipe = true; shown = ''; } pipe = file === null ? out : ''; if (last) ok = !io.code;
    });
  }
  const l = shown.split('\n'); return { wipe, text:l.length > 400 ? l.slice(0, 400).join('\n') + '\n… and more. Try head, or grep for what you need.\n' : shown };
}
/* Tab: finish a command or a file name. Returns the new line, or null when there's nothing to add. */
function termComplete(sh, line){
  const m = termTidy(line).match(/(?:^|[\s|;>&])([^\s|;>&]*)$/), word = m ? m[1] : '', before = line.slice(0, line.length - word.length), first = /(^|[|;&])\s*$/.test(before); if (!word && first) return null;
  const cut = word.lastIndexOf('/') + 1, dir = word.slice(0, cut), part = word.slice(cut), n = termAt(sh, (dir || '.').replace(/^~(?=\/)/, TERM_HOME));
  let names = first && !dir ? Object.keys(TERM_HELP).filter(k => k.startsWith(part)) : n.kids && termCan(n, 4) ? [...n.kids].filter(([k]) => k.startsWith(part) && (part || k[0] !== '.')).map(([k, x]) => k + (x.kids ? '/' : '')) : [];
  if (!names.length) return null; let same = names[0]; names.forEach(k => { while (!k.startsWith(same)) same = same.slice(0, -1); });
  return names.length === 1 ? before + dir + same + (same.endsWith('/') ? '' : ' ') : same.length > part.length ? before + dir + same : null;
}
const termPrompt = sh => `${TERM_USER}@catbox:${(sh.cwd + '/').startsWith(TERM_HOME + '/') ? '~' + sh.cwd.slice(TERM_HOME.length) : sh.cwd}$`;

/* ---- The missions. files is the home folder, made fresh each time. A mission ends with an answer, or when done() likes what it sees.
   try is a line-by-line solution: the test plays it, and the last hint shows it. Keep lines in files to 44 characters. ---- */
const termRepeat = (n, f) => Array.from({ length:n }, (_, i) => f(i)).join('\n') + '\n', termTwo = n => String(n).padStart(2, '0');
const TERM_PROCS = () => [{ user:'root', pid:1, cmd:'init' }, { user:'ping', pid:118, cmd:'catnapd --all-day' }, { user:TERM_USER, pid:233, cmd:'nap-timer 20m', oops:'That was my nap timer! “Start over” brings it back.' }, { user:TERM_USER, pid:402, cmd:'bash' }];
const TERM_CLOCK = i => `${termTwo(18 + Math.floor(i / 10) < 24 ? 18 + Math.floor(i / 10) : Math.floor(i / 10) - 6)}:${termTwo(i % 10 * 6 + 1)}`;
const TERM_DID = ['opened the window', 'closed the window', 'turned on the lamp', 'turned off the lamp', 'moved the mouse', 'sat on the keyboard', 'looked at a bird'];
const TERM_LOGINS = 'ping mochi ping guest ping mochi ping ping guest mochi ping bubbles ping mochi guest ping ping mochi ping guest'.split(' ');
const TERM_SHOP = { 'hours.txt':'Open all night\nClosed for naps\n', 'menu.txt':'Tuna, 1 can a day\nMilk, on Sundays\n', 'prices.txt':'Tuna 2 dollars\nMilk 3 dollars\n' };
const TERM_NOTE = 'Dear cat,\n\nA full cat does not go fishing.\nSo I ordered the tuna. Eat up!\n\nYours from the bowl,\nBubbles the goldfish\n';
const TERM_MISSIONS = [
  { id:'tlook', title:'Forty cans of tuna', skill:'Looking around', cmds:['ls', 'cat'],
    story:'Welcome to my computer. Its name is catbox. This morning a truck brought me a mountain of tuna, and I didn’t order it. Okay, I’m not upset. But who did? See what’s in this folder, then read the receipt.',
    files:() => ({ 'receipt.txt':'TUNA TOWN\nItem: tuna, in water\nCans: 40\nPaid by: Ping\nOrdered from: catbox\n', 'todo.txt':'1. Nap\n2. Snack\n3. Nap\n' }),
    ask:'How many cans were ordered?', answer:['40', 'forty', '40 cans'], hints:['List the files first: ls'], try:['ls', 'cat receipt.txt', 'answer 40'],
    why:'ls lists what’s there, and cat shows what’s inside. Most work on a Linux computer starts with those two. And no, cat isn’t named after me. It’s short for “concatenate”, which means to join together.', src:'https://man7.org/linux/man-pages/man1/cat.1.html' },
  { id:'tcd', title:'The bottom drawer', skill:'Moving between folders', cmds:['cd', 'pwd'],
    story:'The receipt says the order came from right here, on catbox. I keep my papers in my desk. Go into the desk folder, then into the drawer, and look around.',
    files:() => ({ desk:{ 'lamp.txt':'It is on.\n', drawer:{ 'sticky.txt':'The order went out at MIDNIGHT.\nI was asleep at midnight!\n', 'button.txt':'A nice round button. Mine.\n' } }, 'receipt.txt':'See mission 1.\n' }),
    ask:'When did the order go out?', answer:['midnight', 'at midnight', '12 am', '00:00'], hints:['Folders open with cd. Try: cd desk'], try:['cd desk/drawer', 'ls', 'cat sticky.txt', 'answer midnight'],
    why:'cd means “change directory”, and a directory is a folder. Lost? pwd shows where you are, cd .. goes up one, and cd by itself takes you home.', src:'https://man7.org/linux/man-pages/man1/pwd.1.html' },
  { id:'thide', title:'Now you see it', skill:'Finding hidden files', cmds:['ls -a'],
    story:'Somebody was in my kitchen folder. It looks almost empty, but I smell something. On Linux, a file whose name starts with a dot stays hidden until you ask.',
    files:() => ({ kitchen:{ 'crumbs.txt':'Just crumbs.\n', '.shopping':'1. tuna, 40 cans\n2. fish flakes, 1 jar\n' } }),
    ask:'What’s the second thing on the hidden list?', answer:['fish flakes', 'fish flakes 1 jar', 'flakes', '1 jar of fish flakes'], hints:['Add -a to ls. It means “all”.'], try:['cd kitchen', 'ls -a', 'cat .shopping', 'answer fish flakes'],
    why:'Dot files are mostly settings, hidden to keep things tidy. But hiding isn’t security, and intruders use the same trick. So a careful look always includes ls -a. Now, who around here eats fish flakes?', src:'https://man7.org/linux/man-pages/man1/ls.1.html' },
  { id:'tgrep', title:'A needle in the yarn', skill:'Searching a log', cmds:['grep'],
    story:'catbox writes down everything that happens, in house.log. It’s long. Don’t read it all! Ask for only the lines about tuna.',
    files:() => ({ 'house.log':termRepeat(90, i => `${TERM_CLOCK(i)} ${i === 60 ? 'order-tuna.sh sent an order' : 'ping ' + TERM_DID[i * 5 % 7]}`) }),
    ask:'At what time was the tuna ordered?', answer:['00:01', '0:01', '12:01 am', '12:01'], hints:['It goes: grep, the word, the file.'], try:['grep tuna house.log', 'answer 00:01'],
    why:'grep prints only the lines that match. Security people use it, or tools like it, all day, because a busy computer can write thousands of lines an hour. Add -i to ignore capitals.', src:'https://man7.org/linux/man-pages/man1/grep.1.html' },
  { id:'tcount', title:'Knock, knock, knock', skill:'Counting with a pipe', cmds:['|', 'wc -l'],
    story:'Before the order, somebody kept guessing my password. Every wrong guess says FAILED in login.log. The | sign is a pipe. It pours what one command says into the next, and wc -l counts lines.',
    files:() => ({ 'login.log':termRepeat(40, i => `23:${termTwo(10 + i)} ${i === 39 ? 'ok     ping' : i % 3 === 2 ? 'ok     mochi' : 'FAILED ping'}`) }),
    ask:'How many guesses FAILED?', answer:['26', 'twenty six'], hints:['First find them: grep FAILED login.log', 'Then pour that into wc -l with a | between them.'], try:['grep FAILED login.log | wc -l', 'answer 26'],
    why:'Small tools joined by pipes can answer big questions. That many failures for one name can mean somebody is guessing. A long password and two-step login stop most of that. (grep -c counts, too.)', src:'https://man7.org/linux/man-pages/man1/wc.1.html' },
  { id:'tsort', title:'The odd one out', skill:'Finding what’s rare', cmds:['sort', 'uniq -c'],
    story:'users.txt has one line for every time somebody logged in. I know almost everyone on it. Sort the names so the same ones sit together. Then uniq -c folds them up and counts them.',
    files:() => ({ 'users.txt':TERM_LOGINS.join('\n') + '\n' }),
    ask:'Who logged in only once?', answer:['bubbles'], hints:['Start with: sort users.txt', 'Add a pipe, then uniq -c.'], try:['sort users.txt | uniq -c', 'answer bubbles'],
    why:'Counting things and looking at the rarest is a real way to hunt for trouble. It’s called stacking. Rare isn’t always bad, but it’s worth a look. uniq only folds neighbors, so sort first. Bubbles… where do I know that name?', src:'https://man7.org/linux/man-pages/man1/uniq.1.html' },
  { id:'tfind', title:'Up in the attic', skill:'Finding a file by name', cmds:['find'],
    story:'The log said a file called order-tuna.sh sent the order. It’s a script, which is a list of commands to run. It’s somewhere in this mess of boxes, and I’m not opening every box.',
    files:() => ({ attic:Object.fromEntries(Array.from({ length:9 }, (_, i) => ['box' + (i + 1), i === 6 ? { old:{ 'order-tuna.sh':'#!/bin/bash\n# Every midnight: 40 cans, for the cat.\n', 'sock.txt':'Warm.\n' } } : { ['toy' + (i + 1) + '.txt']:'Squeak.\n' }])), basement:{ 'pipes.txt':'Drip.\n' } }),
    ask:'Which box is it in?', answer:['box7', '7', 'box 7', 'attic/box7', 'attic/box7/old', './attic/box7/old', './attic/box7/old/order-tuna.sh', 'attic/box7/old/order-tuna.sh', 'box7/old'], hints:['It goes: find, where to look, -name, the name. A dot means “right here”.'], try:['find . -name order-tuna.sh', 'answer box7'],
    why:'find walks through every folder for you. Don’t know the whole name? Use a star, in quotes: find . -name "*.sh" finds every script.', src:'https://man7.org/linux/man-pages/man1/find.1.html' },
  { id:'tkeep', title:'Keep the evidence', skill:'Saving a copy', cmds:['mkdir', 'cp'],
    story:'We found the script. Before anybody cleans up, save a copy. Good detectives work on the copy and leave the original where it was.',
    files:() => ({ 'order-tuna.sh':'#!/bin/bash\n# Every midnight: 40 cans, for the cat.\n', 'house.log':'00:01 order-tuna.sh sent an order\n' }),
    ask:'Make a folder called evidence, and copy both files into it. Leave the originals here.', done:sh => { const f = p => { const n = termAt(sh, TERM_HOME + '/' + p); return typeof n !== 'string' && !n.kids && n.text; }, want = TERM_MISSIONS.find(m => m.id === 'tkeep').files(); return Object.keys(want).every(k => f(k) === want[k] && f('evidence/' + k) === want[k]); },
    hints:['First: mkdir evidence', 'cp can copy two files at once. The last word is where they go.'], try:['mkdir evidence', 'cp order-tuna.sh house.log evidence', 'ls evidence'],
    why:'cp copies and mv moves. When something goes wrong, copy the logs early, because they can be erased or written over. Real investigators also save each file’s fingerprint, to show the copy is exact. We’ll do that soon.', src:'https://man7.org/linux/man-pages/man1/cp.1.html' },
  { id:'tlock', title:'Dear diary', skill:'Changing permissions', cmds:['ls -l', 'chmod'],
    story:'While you were busy, I checked my diary. Anybody on catbox can read it! Look at the letters in ls -l. After the first dash come three groups of three: the owner, the group, then everybody else. r is read (4), w is write (2) and x is run (1).',
    files:() => ({ 'diary.txt':'Dear diary, today I met a bird.\nIt did not want to be friends.\n', 'poem.txt':'Roses are red. I knocked them over.\n' }),
    ask:'Make diary.txt private: the owner can read and write it, and nobody else can do anything.', done:sh => { const n = termAt(sh, TERM_HOME + '/diary.txt'); return typeof n !== 'string' && !n.kids && n.mode === 0o600; },
    hints:['Add it up for each group. The owner needs 4 + 2. Everybody else needs 0.', 'That makes 6, 0 and 0.'], try:['ls -l', 'chmod 600 diary.txt', 'ls -l'],
    why:'600 means rw for the owner and nothing for anybody else. It’s the usual setting for private keys, and SSH won’t use a key that others can read. Give people only the access they need.', src:'https://man7.org/linux/man-pages/man1/chmod.1.html' },
  { id:'thash', title:'The changed menu', skill:'Checking fingerprints', cmds:['sha256sum -c'],
    story:'One of my shop files was changed, but I can’t tell which. Good thing I saved their fingerprints last week, in good.txt. A fingerprint, or hash, comes out completely different if even one letter changes.',
    files:() => ({ ...TERM_SHOP, 'menu.txt':'Tuna, 40 cans a day\nMilk, on Sundays\n', 'good.txt':Object.keys(TERM_SHOP).map(k => `${termSha(TERM_SHOP[k])}  ${k}\n`).join('') }),
    ask:'Which file was changed?', answer:['menu.txt', 'menu', 'the menu'], hints:['sha256sum shows fingerprints. With -c, it checks a list for you.'], try:['sha256sum -c good.txt', 'answer menu.txt'],
    why:'sha256sum -c works out each fingerprint again and compares it with your list. Many download pages post one, so you can check that a file arrived unchanged. Keep the list somewhere an intruder can’t edit.', src:'https://man7.org/linux/man-pages/man1/sha256sum.1.html' },
  { id:'tkill', title:'It’s still running', skill:'Stopping a program', cmds:['ps aux', 'kill'],
    story:'Uh-oh. The tuna script is running again right now! List every program with ps aux. Each one has a number, called a PID. Look for something running out of /tmp, a folder where anyone can drop a file.',
    files:() => ({ 'plan.txt':'Find it. Stop it. Nap.\n' }), procs:() => [...TERM_PROCS(), { user:TERM_USER, pid:377, cmd:'/tmp/.x/order-tuna.sh' }],
    ask:'Stop the tuna script, and nothing else.', done:sh => !sh.procs.some(p => p.pid === 377) && sh.procs.some(p => p.pid === 233),
    hints:['Find the line that ends in order-tuna.sh. The PID is the number in the middle.', 'It goes: kill, then the number.'], try:['ps aux', 'kill 377', 'ps aux'],
    why:'kill asks a program to stop, and kill -9 doesn’t ask. In a real break-in, teams often cut the computer off the network and save evidence first, since stopping a program can wipe clues from memory. (The real ps aux shows more columns.)', src:'https://man7.org/linux/man-pages/man1/ps.1.html' },
  { id:'tend', title:'Who is Bubbles?', skill:'Putting it all together', cmds:['base64 -d'],
    story:'Every clue points to one name. Bubbles has a home on catbox, at /home/bubbles. It’s my computer, so you have my permission to look. If you find a scrambled note, base64 -d can unscramble it.',
    files:() => ({ 'clues.txt':'Fish flakes on the list.\n26 bad guesses.\nLogged in once. Name: bubbles\n' }), homes:() => ({ bubbles:termDir({ 'castle.txt':'It is plastic. I love it.\n', '.history':'nano /tmp/.x/order-tuna.sh\nbase64 note.txt > .note\nrm note.txt\n', '.note':termTo64(TERM_NOTE).replace(/.{40}/g, '$&\n') + '\n' }, 'bubbles') }),
    ask:'What kind of animal is Bubbles?', answer:['goldfish', 'a goldfish', 'the goldfish', 'gold fish', 'fish', 'a fish'], hints:['Go there with cd /home/bubbles, and look for hidden files.', 'The history file shows what Bubbles typed. The note is called .note'], try:['cd /home/bubbles', 'ls -a', 'cat .history', 'base64 -d .note', 'answer goldfish'],
    why:'My goldfish! It wanted me too full to go fishing. That’s the cleverest thing anyone in this house has done. You read logs, counted, searched, saved evidence, checked hashes and stopped a program, all by typing. Those are real Linux skills, and they work on real computers. Use them on your own, or where you have permission.', src:'https://man7.org/linux/man-pages/man1/base64.1.html' },
];
/* A computer to play with, with nothing to solve. */
const TERM_FREE = { id:'', title:'Just play', free:true, cmds:[], story:'No mission, no clock. Make files, move things, break stuff. It’s all pretend, and “Start over” puts it back.',
  files:() => ({ 'readme.txt':'This is your sandbox. Dig!\nType help to see the commands.\n', '.secret':'You looked! Good.\n', birds:{ 'birds.csv':'name,color,rude\nrobin,red,no\ncrow,black,yes\njay,blue,yes\nfinch,yellow,no\n' }, logs:{ 'web.log':termRepeat(60, i => `192.0.2.${[7, 21, 7, 40, 7, 21][i % 6]} ${i % 11 === 5 ? 404 : 200} /${['', 'cats', 'maps', 'tuna'][i % 4]}`) } }) };
function termNew(m){
  const home = termDir(m.files()), root = termDir({}, 'root'); root.kids.set('home', termDir({ guest:home, ...(m.homes ? m.homes() : {}) }, 'root')); root.kids.set('tmp', termDir({}, 'root', 0o777)); root.kids.set('etc', termDir({ hostname:'catbox\n' }, 'root'));
  return { root, cwd:TERM_HOME, was:TERM_HOME, past:[], pid:410, procs:(m.procs || TERM_PROCS)(), said:'', lost:'' };
}
const termRight = (m, reply) => !!m.answer && m.answer.some(a => normal(a) === normal(reply));
/* After a line runs: is the mission done? A bare answer counts, too, if it wasn't a command. */
const termSolved = (m, sh) => m.answer ? termRight(m, sh.said || sh.lost) : !!m.done && m.done(sh);
const termDone = () => TERM_MISSIONS.filter(m => caseDone(m.id)).length, termNext = () => TERM_MISSIONS.find(m => !caseDone(m.id));
const termWorth = m => m.id === 'tend' ? FINALE_POINTS : CASE_POINTS;
const termPoints = () => TERM_MISSIONS.filter(m => caseDone(m.id)).reduce((n, m) => n + termWorth(m), 0);
FIELD_BADGES.push(
  { icon:'⌨️', name:'Command line cat', how:'Finish 6 missions in Ping’s Terminal', ok:() => termDone() >= 6 },
  { icon:'🐟', name:'Something fishy', how:'Find out who ordered the tuna', ok:() => caseDone('tend') });

/* ---- Page half ---- */
function showTerminal(){
  screen('Ping’s Terminal', 'Learn real Linux commands on a pretend computer. Nothing you type can break anything or leave this page.');
  const next = termNext();
  TERM_MISSIONS.forEach((m, i) => { const got = caseDone(m.id), b = fieldRow(`${i + 1}. ${got || m === next ? m.title : 'Sealed'}`, got ? '✓ Done' : m === next ? `+${termWorth(m)}` : '🔒', got, () => showMission(m)); b.disabled = !got && m !== next; });
  fieldRow('Just play', 'Open', false, () => showMission(TERM_FREE));
  row(miniButton('Back', openField));
}
function showMission(m){
  let sh = termNew(m), tip = 0, at = 0, draft = '', over = false; const had = !m.free && caseDone(m.id);
  screen(m.title, m.story);
  if (m.cmds.length){ const d = document.createElement('p'); d.className = 'termnew'; d.append('New here: '); m.cmds.forEach(c => { const k = document.createElement('code'); k.textContent = c; d.append(k, ' '); }); questBody.appendChild(d); }
  if (m.ask){ const p = document.createElement('p'); p.className = 'caseask'; p.textContent = m.ask; questBody.appendChild(p); }
  const box = document.createElement('div'); box.className = 'term';
  const log = document.createElement('pre'); log.className = 'termlog'; log.tabIndex = 0; log.setAttribute('role', 'log'); log.setAttribute('aria-label', 'Terminal output');
  const form = document.createElement('form'); form.className = 'termline'; const label = document.createElement('label'), input = document.createElement('input'), enter = document.createElement('button');
  input.id = 'termInput'; label.htmlFor = input.id; Object.entries({ type:'text', autocapitalize:'none', autocorrect:'off', autocomplete:'off', spellcheck:'false', enterkeyhint:'go', maxlength:'500', 'aria-label':'Type a command' }).forEach(([k, v]) => input.setAttribute(k, v));
  enter.type = 'submit'; enter.className = 'minibtn primary'; enter.textContent = 'Run'; form.append(label, input, enter); box.append(log, form); questBody.appendChild(box);
  const print = (text, cls) => { if (!text) return; const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = text; log.appendChild(s); while (log.childNodes.length > 300) log.firstChild.remove(); log.scrollTop = log.scrollHeight; };
  const prompt = () => { label.textContent = termPrompt(sh); }, put = (s, back = 0) => { input.value = s; input.focus({ preventScroll:true }); input.setSelectionRange(s.length - back, s.length - back); };
  const older = () => { if (at === sh.past.length) draft = input.value; if (at > 0) put(sh.past[--at]); }, newer = () => { if (at < sh.past.length) put(++at === sh.past.length ? draft : sh.past[at]); };
  const tab = () => { const s = termComplete(sh, input.value); if (s !== null) put(s); return s !== null; };
  const reset = () => { sh = termNew(m); at = 0; draft = ''; log.textContent = ''; print(m.free ? 'Type help to see what you can do.\n' : `Type a command, then press Enter.${m.answer ? ' When you know, type: answer, then what you found.' : ' I’ll notice when it’s done.'}\n`, 'termping'); prompt(); };
  form.onsubmit = e => {
    e.preventDefault(); const line = input.value; if (!line.trim()) return; const shown = `${termPrompt(sh)} ${termTidy(line).trim()}\n`, r = termRun(sh, line); input.value = ''; at = sh.past.length; draft = '';
    if (r.wipe) log.textContent = ''; else print(shown, 'termcmd');
    const won = !m.free && !over && termSolved(m, sh); if (!won || sh.said || !sh.lost) print(r.text);
    if (won){ over = true; print('Ping: Yes! That’s it.\n', 'termping'); finish(); }
    else if (sh.said && !over) print(m.answer ? 'Ping: Not that. Take another look.\n' : m.free ? 'Ping: There’s no question here. Go wild.\n' : 'Ping: This one isn’t a question. Do it, and I’ll notice.\n', 'termping');
    else if (sh.lost && m.answer && !over) print('Ping: If that’s your answer, type the word answer first.\n', 'termping');
    prompt(); if (!won) input.focus({ preventScroll:true });
  };
  input.onkeydown = e => {
    if (e.key === 'ArrowUp'){ e.preventDefault(); older(); } else if (e.key === 'ArrowDown'){ e.preventDefault(); newer(); }
    else if (e.key === 'Tab' && !e.shiftKey && input.value.trim() && tab()) e.preventDefault(); /* otherwise Tab moves on, so nobody gets stuck */
    else if (e.key === 'l' && e.ctrlKey){ e.preventDefault(); log.textContent = ''; }
  };
  log.onclick = () => { if (!String(getSelection())) input.focus({ preventScroll:true }); };
  /* Symbols that are hard to reach on a phone. */
  const keys = document.createElement('div'); keys.className = 'termkeys'; const key = (text, name, fn) => { const b = miniButton(text, fn); b.setAttribute('aria-label', name); b.onpointerdown = e => e.preventDefault(); keys.appendChild(b); };
  const type = s => { const a = input.selectionStart, b = input.selectionEnd, v = input.value; put(v.slice(0, a) + s + v.slice(b), v.length - b); };
  key('Tab', 'Finish the name', () => { if (!tab()) input.focus({ preventScroll:true }); }); key('↑', 'Last command', older); key('↓', 'Next command', newer); [['|', 'Pipe'], ['-', 'Dash'], ['/', 'Slash'], ['.', 'Dot'], ['*', 'Star'], ['>', 'Save to a file']].forEach(([s, n]) => key(s, n, () => type(s))); questBody.appendChild(keys);
  const end = document.createElement('div'); end.className = 'termdone'; questBody.appendChild(end); const msg = fieldNote(''); msg.setAttribute('role', 'status');
  const learned = badges => {
    end.innerHTML = `<div class="qtag">Mission done · ${esc(m.skill)}</div>` + badgeHtml(badges); const p = document.createElement('p'), a = document.createElement('a'); p.textContent = m.why + ' '; a.href = m.src; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Read the manual page'; p.appendChild(a); end.appendChild(p);
    const after = TERM_MISSIONS[TERM_MISSIONS.indexOf(m) + 1], d = document.createElement('div'); d.className = 'btnrow'; d.append(primary(miniButton(after ? 'Next mission' : 'See my badge', after ? () => showMission(after) : showBadge))); end.appendChild(d);
  };
  function finish(){ msg.textContent = ''; const badges = had ? [] : earn(() => { Q.field.cases[m.id] = TODAY_YMD; }); document.getElementById('questScore').textContent = scoreLine(); learned(badges); end.tabIndex = -1; if (!document.body.classList.contains('ping-gift')) end.focus({ preventScroll:true }); end.scrollIntoView({ block:'nearest' }); }
  if (had){ over = true; learned([]); }
  const help = () => { if (tip < m.hints.length){ msg.textContent = m.hints[tip++]; return; } msg.textContent = 'Type these, one line at a time: ' + m.try.join('  then  '); };
  row(...(m.hints ? [miniButton('Hint', help)] : []), miniButton('Start over', () => { reset(); msg.textContent = 'Fresh start. Everything is back.'; input.focus({ preventScroll:true }); }), miniButton('All missions', showTerminal));
  reset();
}
