#!/usr/bin/env python3
"""Mirrors the rider and driver apps in docs/RELEASES.md on the "Tamil Taxi app releases" board, a GitHub Project of
the Tamil-Taxi org (https://github.com/orgs/Tamil-Taxi/projects/2), so the board always matches the apps.

Cards (all with App, Version, Code, Kind, Status, Date and Tag):
  a version card per entry, the app's Next release included, titled "Rider 0.1.5 (6)", Kind Version, with the
    entry's Track and Commit and its text;
  a change card per fix or feature line in the entry, titled after the line's bold title (or its first sentence),
    Kind Fix when the line starts `Fix · ` (`- **Fix · Title:** …`, `- Fix · …`), else Feature, with its version's
    Status and the line's commit hash when it starts with one.

A version's Status comes from its entry:
  Next release  the app's "### Next release: X.Y.Z (code N)"
  Live          the newest entry whose Status says "live" or "available to testers"
  Replaced      every entry older than the live one
  In review     a newer entry whose Status says "review"
  Built         any other newer entry (bundle built, not uploaded)

Safe to run again: it adds missing cards (a new version on top, a new change under its version), updates the rest and
removes the cards whose line is gone from RELEASES.md. Needs `gh` signed in with the `project` scope
(`gh auth refresh -s project`); the Actions token can't reach an org's projects, so it runs by hand or from the
post-commit hook in scripts/git-hooks (docs/GITHUB.md §9b).

  python3 scripts/sync_release_board.py --dry-run   # print the cards (no gh, no network)
"""
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
RELEASES = ROOT / 'docs' / 'RELEASES.md'
REPO = 'Tamil-Taxi/tamiltaxi-v1'
OWNER = REPO.split('/')[0]
BOARD = 'Tamil Taxi app releases'
APPS = {'com.tamiltaxi.passenger': 'Rider', 'com.tamiltaxi.driver': 'Driver'}
TRACKS = ('Internal testing', 'Closed testing', 'Open testing', 'Production')
FIELDS = ('App', 'Version', 'Code', 'Kind', 'Status', 'Track', 'Date', 'Tag', 'Commit')

HEADING = re.compile(r'^(Next release: )?(\d+\.\d+\.\d+) \(code (\d+)\)(?: · (\d{1,2} \w{3} \d{4}))?')
RELEASE_LINE = re.compile(r'^Release: `([^`]+)` at `([0-9a-f]{7,40})`\s*$')
META = re.compile(r'^- \*\*(Track:|Built from|Release notes:)')
RELATIVE_LINK = re.compile(r'\]\((?!https?://|#)([^)]+)\)')
KEY = re.compile(r'<!-- board-key: (.+?) -->')
RELEASES_URL = f'https://github.com/{REPO}/blob/main/docs/RELEASES.md'


def absolute_links(text):
    return RELATIVE_LINK.sub(lambda l: f'](https://github.com/{REPO}/blob/main/{os.path.normpath("docs/" + l[1])})', text)


def bullets(block):
    """The `- ` lines of an entry, each with its wrapped lines joined."""
    found, current = [], None
    for line in block:
        if line.startswith('- '):
            current = [line]
            found.append(current)
        elif current and line.startswith('  ') and line.strip():
            current.append(line.strip())
        else:
            current = None
    return [' '.join(b) for b in found]


def short(text):
    """A card title from a plain line: its first sentence without asides in brackets, at most 80 characters."""
    text = re.sub(r' \([^()]*\)', '', text.replace('**', '').replace('`', ''))
    title = re.split(r'(?<=[\w"])\. ', text, maxsplit=1)[0].rstrip('.')
    return title if len(title) <= 80 else title[:80].rsplit(' ', 1)[0].rstrip(',;:') + '…'


def change(line):
    """(title, kind, sha) of a change line."""
    text = line[2:]
    m = re.match(r'`([0-9a-f]{7,40})` ', text)
    sha = m[1] if m else None
    text = text[m.end():] if m else text
    kind = 'Fix' if re.match(r'(\*\*)?Fix · ', text) else 'Feature'
    text = re.sub(r'^(\*\*)?Fix · ', r'\1', text)
    m = re.match(r'\*\*(.+?):\*\*', text)
    return (m[1].replace('`', '') if m else short(text)), kind, sha


def entry(app, heading, block):
    """The version card and change cards of one `###` entry."""
    m = HEADING.match(heading)
    if not m:
        sys.exit(f'RELEASES.md: "### {heading}" under {app} is not "X.Y.Z (code N) · D Mon YYYY" or "Next release: …"')
    release = next((RELEASE_LINE.match(line) for line in block if RELEASE_LINE.match(line)), None)
    lines = bullets(block)
    track = next((b.split('**Track:**', 1)[1].strip() for b in lines if '**Track:**' in b), '')
    status = next((b.split('**Status:**', 1)[1].strip() for b in lines if '**Status:**' in b), '')
    status = re.split(r'\.\s', status, maxsplit=1)[0].lower()  # first sentence only
    title = f'{app} {m[2]} ({m[3]})'
    shared = {
        'App': app,
        'Version': m[2],
        'Code': int(m[3]),
        'Date': datetime.strptime(m[4], '%d %b %Y').date().isoformat() if m[4] else None,
        'Tag': release[1] if release else None,
    }
    links = [f'[docs/RELEASES.md]({RELEASES_URL})']
    if release:
        links.insert(0, f'Release [`{release[1]}`](https://github.com/{REPO}/releases/tag/{quote(release[1])})')
    body = '\n'.join(line for line in block if not RELEASE_LINE.match(line)).strip()
    version = {
        'key': title,
        'title': title,
        'next': bool(m[1]),
        'live': bool(re.search(r'\blive\b|available to testers', status)),
        'review': 'review' in status,
        'body': f'{absolute_links(body) or "Nothing yet."}\n\n---\n{" · ".join(links)}',
        'fields': {**shared, 'Kind': 'Version', 'Track': next((t for t in TRACKS if track.startswith(t)), None),
                   'Commit': release[2] if release else None},
    }
    changes = []
    for line in lines:
        if META.match(line):
            continue
        name, kind, sha = change(line)
        changes.append({
            'key': f'{title} · {name}',
            'title': name,
            'version': title,
            'body': f'{absolute_links(line[2:])}\n\n---\nIn **{title}** · {" · ".join(links)}',
            'fields': {**shared, 'Kind': kind, 'Track': None, 'Commit': sha},
        })
    return version, changes


def parse(text):
    """Every card, in RELEASES.md order: each version card followed by its change cards."""
    entries, app, heading, block = [], None, None, []
    for line in text.splitlines() + ['---']:
        if line.startswith(('## ', '### ', '---')):
            if app and heading is not None:
                entries.append(entry(app, heading, block))
            heading, block = (line[4:], []) if line.startswith('### ') else (None, [])
            if line.startswith('## '):
                app = next((name for package, name in APPS.items() if package in line), None)
        elif heading is not None:
            block.append(line)
    for name in APPS.values():
        mine = [v for v, _ in entries if v['fields']['App'] == name]
        live = max((v['fields']['Code'] for v in mine if v['live'] and not v['next']), default=0)
        for v in mine:
            code = v['fields']['Code']
            v['fields']['Status'] = ('Next release' if v['next'] else 'Replaced' if code < live else
                                     'Live' if code == live else 'In review' if v['review'] else 'Built')
    cards = []
    for v, changes in entries:
        for c in changes:
            c['fields']['Status'] = v['fields']['Status']
        cards += [v, *changes]
    for c in cards:
        c['body'] += f'\n<!-- board-key: {c["key"]} -->'
    keys = [c['key'] for c in cards]
    twice = sorted({k for k in keys if keys.count(k) > 1})
    if twice:
        sys.exit('RELEASES.md: two lines in one version give the same card title: ' + '; '.join(twice))
    return cards


def gql(query, **variables):
    out = subprocess.run(['gh', 'api', 'graphql', '--input', '-'], cwd=ROOT, capture_output=True, text=True,
                         input=json.dumps({'query': query, 'variables': variables}))
    data = json.loads(out.stdout or '{}')
    if out.returncode or data.get('errors'):
        sys.exit(f'gh api graphql failed: {out.stderr.strip() or out.stdout.strip()}')
    return data['data']


def board():
    """The board's id, its fields ({name: (id, {option: id})}) and its draft cards ({key: card})."""
    found = gql('query($o: String!, $q: String!) { organization(login: $o) { projectsV2(first: 20, query: $q) {'
                ' nodes { id title } } } }', o=OWNER, q=BOARD)['organization']['projectsV2']['nodes']
    project = next((p['id'] for p in found if p['title'] == BOARD), None)
    if not project:
        sys.exit(f'No project "{BOARD}" in {OWNER}: see docs/GITHUB.md')
    value = '... on ProjectV2FieldCommon { name }'
    fields, items, after = None, {}, None
    while True:
        data = gql('query($p: ID!, $after: String) { node(id: $p) { ... on ProjectV2 {'
                   ' fields(first: 50) { nodes { ... on ProjectV2FieldCommon { id name }'
                   '  ... on ProjectV2SingleSelectField { options { id name } } } }'
                   ' items(first: 100, after: $after) { pageInfo { hasNextPage endCursor }'
                   '  nodes { id content { ... on DraftIssue { id title body } }'
                   '  fieldValues(first: 30) { nodes {'
                   f'   ... on ProjectV2ItemFieldTextValue {{ text field {{ {value} }} }}'
                   f'   ... on ProjectV2ItemFieldNumberValue {{ number field {{ {value} }} }}'
                   f'   ... on ProjectV2ItemFieldDateValue {{ date field {{ {value} }} }}'
                   f'   ... on ProjectV2ItemFieldSingleSelectValue {{ name field {{ {value} }} }}'
                   ' } } } } } } }', p=project, after=after)['node']
        fields = fields or {f['name']: (f['id'], {o['name']: o['id'] for o in f.get('options', [])})
                            for f in data['fields']['nodes'] if f}
        for it in data['items']['nodes']:
            if not it['content'] or 'title' not in it['content']:
                continue  # an issue or pull request someone added by hand: not ours
            values = {}
            for v in it['fieldValues']['nodes']:
                if v and v.get('field'):
                    values[v['field']['name']] = next(v[k] for k in ('text', 'number', 'date', 'name') if k in v)
            content = it['content']
            key = KEY.search(content['body'] or '')
            items[key[1] if key else content['title']] = {
                'id': it['id'], 'draft': content['id'], 'title': content['title'], 'body': content['body'],
                'values': values}
        if not data['items']['pageInfo']['hasNextPage']:
            return project, fields, items
        after = data['items']['pageInfo']['endCursor']


def add(project, card, after=None):
    """A new draft card, moved to the top or under [after]."""
    added = gql('mutation($p: ID!, $t: String!, $b: String) { addProjectV2DraftIssue(input:'
                ' { projectId: $p, title: $t, body: $b }) { projectItem { id content { ... on DraftIssue { id } } } } }',
                p=project, t=card['title'], b=card['body'])['addProjectV2DraftIssue']['projectItem']
    gql('mutation($p: ID!, $i: ID!, $a: ID) { updateProjectV2ItemPosition(input:'
        ' { projectId: $p, itemId: $i, afterId: $a }) { clientMutationId } }', p=project, i=added['id'], a=after)
    return {'id': added['id'], 'draft': added['content']['id'], 'title': card['title'], 'body': card['body'],
            'values': {}}


def update(project, fields, card, have):
    """Brings one card up to date in one request (an aliased mutation per change); returns what changed."""
    inputs = {}
    if have['body'] != card['body'] or have['title'] != card['title']:
        inputs['text'] = ('updateProjectV2DraftIssue', 'UpdateProjectV2DraftIssueInput',
                          {'draftIssueId': have['draft'], 'title': card['title'], 'body': card['body']})
    for name, want in card['fields'].items():
        field, options = fields[name]
        now = have['values'].get(name)
        if want == now or (isinstance(want, int) and now is not None and float(want) == now):
            continue
        target = {'projectId': project, 'itemId': have['id'], 'fieldId': field}
        if want is None:
            inputs[name] = ('clearProjectV2ItemFieldValue', 'ClearProjectV2ItemFieldValueInput', target)
        else:
            value = ({'singleSelectOptionId': options[want]} if options else {'number': want} if name == 'Code'
                     else {'date': want} if name == 'Date' else {'text': want})
            inputs[name] = ('updateProjectV2ItemFieldValue', 'UpdateProjectV2ItemFieldValueInput',
                            {**target, 'value': value})
    if inputs:
        keys = {name: f'm{i}' for i, name in enumerate(inputs)}
        params = ', '.join(f'${keys[n]}: {kind}!' for n, (_, kind, _) in inputs.items())
        calls = ' '.join(f'{keys[n]}: {call}(input: ${keys[n]}) {{ clientMutationId }}'
                         for n, (call, _, _) in inputs.items())
        gql(f'mutation({params}) {{ {calls} }}', **{keys[n]: inp for n, (_, _, inp) in inputs.items()})
    return list(inputs)


def sync(cards):
    project, fields, items = board()
    missing = [name for name in FIELDS if name not in fields]
    if missing:
        sys.exit(f'The board has no field {", ".join(missing)}: see docs/GITHUB.md')
    versions = [c for c in cards if 'version' not in c]
    counts = {'created': 0, 'updated': 0, 'unchanged': 0, 'removed': 0}
    # Oldest version first, each new one moved to the top, so the newest stays on top. Its changes go under it, last
    # line first, so they read in RELEASES.md's order.
    for v in sorted(versions, key=lambda v: (v['fields']['Date'] or '9999', v['fields']['Code'])):
        mine = [c for c in cards if c.get('version') == v['key']]
        for card in [v, *reversed(mine)]:
            have = items.get(card['key'])
            created = have is None
            if created:
                have = items[card['key']] = add(project, card, None if card is v else items[v['key']]['id'])
            changed = update(project, fields, card, have)
            label = f'{card["key"]} [{card["fields"]["Kind"]}, {card["fields"]["Status"]}]'
            if created:
                counts['created'] += 1
                print(f'{label}: created')
            elif changed:
                counts['updated'] += 1
                print(f'{label}: updated ({", ".join(changed)})')
            else:
                counts['unchanged'] += 1
    wanted = {c['key'] for c in cards}
    for key, have in items.items():
        if key not in wanted:
            gql('mutation($p: ID!, $i: ID!) { deleteProjectV2Item(input: { projectId: $p, itemId: $i })'
                ' { deletedItemId } }', p=project, i=have['id'])
            counts['removed'] += 1
            print(f'{key}: removed (no longer in RELEASES.md)')
    print('app releases board: ' + ', '.join(f'{n} {what}' for what, n in counts.items() if n))
    if not counts['created']:
        return
    # GitHub lists a new card a few seconds late; wait for it, or a run straight after this one would add it again.
    for _ in range(30):
        if wanted <= set(board()[2]):
            return
        time.sleep(1)
    sys.exit('New cards are still not listed on the board after 30 s: check it before running this again')


def main():
    cards = parse(RELEASES.read_text())
    if '--dry-run' in sys.argv:
        for c in cards:
            f = c['fields']
            indent = '    ' if 'version' in c else ''
            print(f'{indent}{c["title"]:<{60 - len(indent)}.{60 - len(indent)}} {f["Kind"]:<8} {f["Status"]:<13} '
                  f'{f["Track"] or "":<15} {f["Date"] or "-":<11} {f["Commit"] or ""}')
        return
    sync(cards)


if __name__ == '__main__':
    main()
