#!/usr/bin/env python3
"""What a drill cost, from the Claude Code session files of its working copies.

    drill/cost.py <path prefix> [<path prefix> ...]

A path prefix is where the drill's main checkout lives, e.g.
"/Volumes/X10 Pro/github/drill-auction-phoenix". Every folder a session was
run in whose path starts with it counts: the main checkout and each work's
copy beside it ("<repo>-<work id>"). Give a drill a folder name nothing else
on the machine starts with, and nothing else is counted.

Looks in ~/.claude/projects (where the loop's sessions go) and, if set,
$CLAUDE_CONFIG_DIR/projects (where a person's go); says which is which.

Tokens are added up from each answer's own usage. Dollars are those tokens
at the rates Claude Code itself charged in these same files: each file
carries running totals of tokens and dollars per model, and the rates are
solved from them. Where a model has too few totals to solve, its dollars are
left out and it is named.
"""
import collections, glob, json, os, re, sys

def slug(path):
    return re.sub(r'[^A-Za-z0-9]', '-', path.rstrip('/'))

def trees():
    out = [os.path.expanduser('~/.claude/projects')]
    extra = os.environ.get('CLAUDE_CONFIG_DIR')
    if extra and os.path.join(extra, 'projects') not in out:
        out.append(os.path.join(extra, 'projects'))
    return [t for t in out if os.path.isdir(t)]

FIELDS = ['input_tokens', 'cache_write_5m', 'cache_write_1h', 'cache_read_input_tokens', 'output_tokens']
STATE = ['inputTokens', 'cacheCreationEphemeral5mInputTokens', 'cacheCreationEphemeral1hInputTokens', 'cacheReadInputTokens', 'outputTokens']
samples = collections.defaultdict(list)  # model -> [(tokens per field, dollars)]

def rates(model):
    """Dollars per token for each field, least squares over the model's running totals."""
    rows = samples.get(model) or []
    used = [i for i in range(len(FIELDS)) if any(r[0][i] for r in rows)]
    if len({tuple(r[0]) for r in rows}) < len(used) or not used:
        return None
    scale = 1e6
    a = [[sum(r[0][i] / scale * r[0][j] / scale for r in rows) for j in used] + [sum(r[0][i] / scale * r[1] for r in rows)] for i in used]
    n = len(used)
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(a[r][c]))
        if abs(a[p][c]) < 1e-12:
            return None
        a[c], a[p] = a[p], a[c]
        for r in range(n):
            if r != c:
                f = a[r][c] / a[c][c]
                a[r] = [x - f * y for x, y in zip(a[r], a[c])]
    out = [0.0] * len(FIELDS)
    for k, i in enumerate(used):
        out[i] = a[k][n] / a[k][k] / scale
    return out

def read(path):
    """One session file: tokens per model, first and last time. Notes its running totals."""
    tokens = collections.defaultdict(collections.Counter)
    seen, times = set(), []
    for line in open(path, errors='replace'):
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if d.get('timestamp'):
            times.append(d['timestamp'])
        if d.get('type') == 'cost-state':
            for model, u in (d.get('modelUsage') or {}).items():
                if u.get('costUSD'):
                    samples[model].append(([u.get(k) or 0 for k in STATE], u['costUSD']))
        m = d.get('message')
        if d.get('type') == 'assistant' and isinstance(m, dict) and m.get('usage'):
            key = (m.get('id'), d.get('requestId'))
            if key in seen:
                continue
            seen.add(key)
            u, made = m['usage'], m['usage'].get('cache_creation') or {}
            t = tokens[m.get('model')]
            t['input_tokens'] += u.get('input_tokens') or 0
            t['cache_read_input_tokens'] += u.get('cache_read_input_tokens') or 0
            t['output_tokens'] += u.get('output_tokens') or 0
            t['cache_write_1h'] += made.get('ephemeral_1h_input_tokens') or 0
            t['cache_write_5m'] += (u.get('cache_creation_input_tokens') or 0) - (made.get('ephemeral_1h_input_tokens') or 0)
    return tokens, (min(times), max(times)) if times else None

def main(prefixes):
    rows, total_tokens = [], collections.defaultdict(collections.Counter)
    for tree in trees():
        for prefix in prefixes:
            for folder in sorted(glob.glob(os.path.join(tree, slug(prefix) + '*'))):
                files = glob.glob(os.path.join(folder, '*.jsonl')) + glob.glob(os.path.join(folder, '*', 'subagents', '*.jsonl'))
                per, span = collections.defaultdict(collections.Counter), []
                for f in files:
                    t, s = read(f)
                    for model, c in t.items():
                        total_tokens[model].update(c); per[model].update(c)
                    if s: span += list(s)
                rows.append((os.path.basename(folder)[len(slug(prefix)):] or '(main checkout)', 'loop' if tree.startswith(os.path.expanduser('~/.claude')) else 'person', len(files), per, (min(span)[:16], max(span)[:16]) if span else ('', '')))
    if not rows:
        sys.exit('no sessions found for: ' + ', '.join(prefixes))
    price = {m: rates(m) for m in total_tokens}
    cost = lambda per: sum(sum(t[f] * r for f, r in zip(FIELDS, price[m])) for m, t in per.items() if price[m])
    print(f"{'copy':<50} {'by':<7} {'files':>5} {'in':>8} {'cache write':>12} {'cache read':>12} {'out':>9} {'$':>8}  from .. to (UTC)")
    for name, by, n, per, (a, b) in rows:
        t = collections.Counter()
        for c in per.values(): t.update(c)
        print(f"{name[:50]:<50} {by:<7} {n:>5} {t['input_tokens']:>8,} {t['cache_write_5m'] + t['cache_write_1h']:>12,} {t['cache_read_input_tokens']:>12,} {t['output_tokens']:>9,} {cost(per):>8.2f}  {a} .. {b[11:]}")
    print()
    for model, t in sorted(total_tokens.items(), key=lambda kv: str(kv[0])):
        if not sum(t.values()):
            continue
        r = price[model]
        per_m = '  rates $/M: ' + ', '.join(f"{f.replace('_input_tokens', '').replace('_tokens', '')} {x * 1e6:.2f}" for f, x in zip(FIELDS, r) if x) if r else '  NO RATE: dollars left out'
        print(f"{str(model):<20} ${cost({model: t}):>8.2f}{per_m}")
    print(f"\ntotal: ${cost(total_tokens):,.2f}")

if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
