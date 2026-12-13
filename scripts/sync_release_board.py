#!/usr/bin/env python3
"""Mirrors the rider and driver versions in docs/RELEASES.md on the "Tamil Taxi app releases" board, a GitHub Project
of the Tamil-Taxi org (https://github.com/orgs/Tamil-Taxi/projects/2). One card per version, the app's Next release
included, titled "Rider 0.1.5 (6)", with App, Version, Code, Track, Date, Tag and Commit filled in and the entry's
text as the card's text. Status comes from the entry:

  Next release  the app's "### Next release: X.Y.Z (code N)"
  Live          the newest entry whose Status says "live" or "available to testers"
  Replaced      every entry older than the live one
  In review     a newer entry whose Status says "review"
  Built         any other newer entry (bundle built, not uploaded)

Safe to run again: it adds missing cards (newest at the top) and updates the rest; it never removes a card. Needs `gh`
signed in with the `project` scope (`gh auth refresh -s project`); the Actions token can't reach an org's projects, so
run it by hand after changing an app's entries (docs/GITHUB.md).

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

HEADING = re.compile(r'^(Next release: )?(\d+\.\d+\.\d+) \(code (\d+)\)(?: · (\d{1,2} \w{3} \d{4}))?')
RELEASE_LINE = re.compile(r'^Release: `([^`]+)` at `([0-9a-f]{7,40})`\s*$')
RELATIVE_LINK = re.compile(r'\]\((?!https?://|#)([^)]+)\)')


def first_bullet(block, marker):
    """The `- ` bullet holding [marker], its wrapped lines joined."""
    for i, line in enumerate(block):
        if marker in line:
            lines = [line]
            for more in block[i + 1:]:
                if not more.strip() or more.startswith('- '):
                    break
                lines.append(more.strip())
            return ' '.join(lines)
    return ''


def card(app, heading, block):
    m = HEADING.match(heading)
    if not m:
        sys.exit(f'RELEASES.md: "### {heading}" under {app} is not "X.Y.Z (code N) · D Mon YYYY" or "Next release: …"')
    release = next((RELEASE_LINE.match(line) for line in block if RELEASE_LINE.match(line)), None)
    bullet = first_bullet(block, '**Track:**')
    track = bullet.split('**Track:**', 1)[1].strip() if bullet else ''
    status = bullet.split('**Status:**', 1)[1].strip() if '**Status:**' in bullet else ''
    status = re.split(r'\.\s', status, maxsplit=1)[0].lower()  # first sentence only
    body = '\n'.join(line for line in block if not RELEASE_LINE.match(line)).strip()
    body = RELATIVE_LINK.sub(
        lambda l: f'](https://github.com/{REPO}/blob/main/{os.path.normpath("docs/" + l[1])})', body)
    links = [f'[docs/RELEASES.md](https://github.com/{REPO}/blob/main/docs/RELEASES.md)']
    if release:
        links.insert(0, f'Release [`{release[1]}`](https://github.com/{REPO}/releases/tag/{quote(release[1])})')
    return {
        'title': f'{app} {m[2]} ({m[3]})',
        'next': bool(m[1]),
        'live': bool(re.search(r'\blive\b|available to testers', status)),
        'review': 'review' in status,
        'body': f'{body or "Nothing yet."}\n\n---\n{" · ".join(links)}',
        'fields': {
            'App': app,
            'Version': m[2],
            'Code': int(m[3]),
            'Track': next((t for t in TRACKS if track.startswith(t)), None),
            'Date': datetime.strptime(m[4], '%d %b %Y').date().isoformat() if m[4] else None,
            'Tag': release[1] if release else None,
            'Commit': release[2] if release else None,
        },
    }


def parse(text):
    """Cards for every `###` entry under an app's `##` section, with their Status."""
    cards, app, heading, block = [], None, None, []
    for line in text.splitlines() + ['---']:
        if line.startswith(('## ', '### ', '---')):
            if app and heading is not None:
                cards.append(card(app, heading, block))
            heading, block = (line[4:], []) if line.startswith('### ') else (None, [])
            if line.startswith('## '):
                app = next((name for package, name in APPS.items() if package in line), None)
        elif heading is not None:
            block.append(line)
    for name in APPS.values():
        mine = [c for c in cards if c['fields']['App'] == name]
        live = max((c['fields']['Code'] for c in mine if c['live'] and not c['next']), default=0)
        for c in mine:
            code = c['fields']['Code']
            c['fields']['Status'] = ('Next release' if c['next'] else 'Replaced' if code < live else
                                     'Live' if code == live else 'In review' if c['review'] else 'Built')
    return cards


def gql(query, **variables):
    out = subprocess.run(['gh', 'api', 'graphql', '--input', '-'], cwd=ROOT, capture_output=True, text=True,
                         input=json.dumps({'query': query, 'variables': variables}))
    data = json.loads(out.stdout or '{}')
    if out.returncode or data.get('errors'):
        sys.exit(f'gh api graphql failed: {out.stderr.strip() or out.stdout.strip()}')
    return data['data']


def board():
    """The board's id, its fields ({name: (id, {option: id})}) and its draft cards ({title: card})."""
    found = gql('query($o: String!, $q: String!) { organization(login: $o) { projectsV2(first: 20, query: $q) {'
                ' nodes { id title } } } }', o=OWNER, q=BOARD)['organization']['projectsV2']['nodes']
    project = next((p['id'] for p in found if p['title'] == BOARD), None)
    if not project:
        sys.exit(f'No project "{BOARD}" in {OWNER}: see docs/GITHUB.md')
    value = '... on ProjectV2FieldCommon { name }'
    data = gql('query($p: ID!) { node(id: $p) { ... on ProjectV2 {'
               ' fields(first: 50) { nodes { ... on ProjectV2FieldCommon { id name }'
               '  ... on ProjectV2SingleSelectField { options { id name } } } }'
               ' items(first: 100) { nodes { id content { ... on DraftIssue { id title body } }'
               '  fieldValues(first: 30) { nodes {'
               f'   ... on ProjectV2ItemFieldTextValue {{ text field {{ {value} }} }}'
               f'   ... on ProjectV2ItemFieldNumberValue {{ number field {{ {value} }} }}'
               f'   ... on ProjectV2ItemFieldDateValue {{ date field {{ {value} }} }}'
               f'   ... on ProjectV2ItemFieldSingleSelectValue {{ name field {{ {value} }} }} }} }} }} }} }} }} }}',
               p=project)['node']
    fields = {f['name']: (f['id'], {o['name']: o['id'] for o in f.get('options', [])})
              for f in data['fields']['nodes'] if f}
    items = {}
    for it in data['items']['nodes']:
        if not it['content'] or 'title' not in it['content']:
            continue  # an issue or pull request someone added by hand: not ours
        values = {}
        for v in it['fieldValues']['nodes']:
            if v and v.get('field'):
                values[v['field']['name']] = next(v[k] for k in ('text', 'number', 'date', 'name') if k in v)
        items[it['content']['title']] = {'id': it['id'], 'draft': it['content']['id'], 'body': it['content']['body'],
                                          'values': values}
    return project, fields, items


def sync(cards):
    project, fields, items = board()
    missing = [f'{name}' for name in ['Status', *cards[0]['fields']] if name not in fields] if cards else []
    if missing:
        sys.exit(f'The board has no field {", ".join(missing)}: see docs/GITHUB.md')
    # Oldest first, each new card moved to the top, so the newest stays on top.
    for c in sorted(cards, key=lambda c: (c['fields']['Date'] or '9999', c['fields']['Code'])):
        have = items.get(c['title'])
        if have is None:
            added = gql('mutation($p: ID!, $t: String!, $b: String) { addProjectV2DraftIssue(input:'
                        ' { projectId: $p, title: $t, body: $b }) { projectItem { id content { ... on DraftIssue { id } } } } }',
                        p=project, t=c['title'], b=c['body'])['addProjectV2DraftIssue']['projectItem']
            gql('mutation($p: ID!, $i: ID!) { updateProjectV2ItemPosition(input: { projectId: $p, itemId: $i })'
                ' { clientMutationId } }', p=project, i=added['id'])
            have = {'id': added['id'], 'draft': added['content']['id'], 'body': c['body'], 'values': {}}
            verb = 'created'
        else:
            verb = 'updated'
        inputs, changed = {}, []
        if have['body'] != c['body']:
            inputs['body'] = ('updateProjectV2DraftIssue', 'UpdateProjectV2DraftIssueInput',
                              {'draftIssueId': have['draft'], 'body': c['body']})
            changed.append('text')
        for name, want in c['fields'].items():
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
            changed.append(name)
        if inputs:
            # One request per card: an aliased mutation per change.
            keys = {name: f'm{i}' for i, name in enumerate(inputs)}
            params = ', '.join(f'${keys[n]}: {kind}!' for n, (_, kind, _) in inputs.items())
            calls = ' '.join(f'{keys[n]}: {call}(input: ${keys[n]}) {{ clientMutationId }}'
                             for n, (call, _, _) in inputs.items())
            gql(f'mutation({params}) {{ {calls} }}', **{keys[n]: inp for n, (_, _, inp) in inputs.items()})
            print(f'{c["title"]}: {verb} ({", ".join(changed)}) → {c["fields"]["Status"]}')
        else:
            print(f'{c["title"]}: unchanged ({c["fields"]["Status"]})')
    # GitHub lists a new card a few seconds late; wait for it, or a run straight after this one would add it again.
    for _ in range(30):
        listed = board()[2]
        if all(c['title'] in listed for c in cards):
            return
        time.sleep(1)
    sys.exit('New cards are still not listed on the board after 30 s: check it before running this again')


def main():
    cards = parse(RELEASES.read_text())
    if '--dry-run' in sys.argv:
        for c in cards:
            f = c['fields']
            print(f'{c["title"]:<20} {f["Status"]:<13} {f["Track"] or "-":<15} {f["Date"] or "-":<11} '
                  f'{f["Tag"] or "-"} {f["Commit"] or ""} ({len(c["body"])} chars)')
        return
    sync(cards)


if __name__ == '__main__':
    main()
