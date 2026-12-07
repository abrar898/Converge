"""Starter content for seeded documents, built as Yjs/TipTap snapshots."""
from pycrdt import Doc, XmlElement, XmlFragment, XmlText


def _p(text):
    return XmlElement('paragraph', {}, [XmlText(text)])


def _h(level, text):
    return XmlElement('heading', {'level': level}, [XmlText(text)])


def _ul(items, ordered=False):
    return XmlElement(
        'orderedList' if ordered else 'bulletList', {},
        [XmlElement('listItem', {}, [_p(i)]) for i in items],
    )


def _quote(text):
    return XmlElement('blockquote', {}, [_p(text)])


def build_snapshot(blocks, client_id=1):
    # A fixed client id makes the snapshot byte-identical on every deploy, so a
    # browser that cached an older copy in IndexedDB merges it as a no-op
    # instead of duplicating the text.
    doc = Doc(client_id=client_id)
    doc['default'] = frag = XmlFragment()
    for block in blocks:
        frag.children.append(block)
    return doc.get_update()


def content_for(title):
    make = CONTENT.get(title)
    if make is not None:
        body = make()
    else:
        body = [_h(1, title), _p('Start writing here. Everyone with access sees your changes live.')]
    client_id = 1 + sum(map(ord, title)) % 100_000
    return build_snapshot(body, client_id)


CONTENT = {
    'Welcome to Converge!': lambda: [
        _h(1, 'Welcome to Converge'),
        _p('Converge is a real-time collaborative editor. Open this document in a second '
           'browser window (or sign in as alice in a private window) and type in both: '
           'edits merge instantly, with no conflicts and no save button.'),
        _h(2, 'Try it'),
        _ul([
            'Format text from the toolbar: headings, lists, quotes and code.',
            'Share a document from the Share button and pick editor or viewer access.',
            'Go offline and keep typing. Your changes sync when you reconnect.',
        ]),
        _h(2, 'How it works'),
        _p('Every client holds a Yjs CRDT. Changes travel over a Django Channels WebSocket, '
           'the server merges them with pycrdt and persists a snapshot, so the document '
           'survives restarts.'),
        _quote('Conflict-free by design: two people typing in the same sentence both win.'),
    ],
    'Sprint Planning Notes': lambda: [
        _h(1, 'Sprint 14 planning'),
        _p('Goal: ship offline editing and the new sharing dialog.'),
        _h(2, 'Committed'),
        _ul(['Offline queue with IndexedDB', 'Share dialog redesign', 'Presence avatars in the header']),
        _h(2, 'Stretch'),
        _ul(['Comment threads', 'Version history view']),
        _h(2, 'Risks'),
        _p('WebSocket reconnect storms when the server restarts. Mitigated with jittered backoff.'),
    ],
    'Project Roadmap 2024': lambda: [
        _h(1, 'Product roadmap'),
        _h(2, 'Now'),
        _ul(['Real-time editing', 'Role-based sharing', 'Offline support']),
        _h(2, 'Next'),
        _ul(['Comments and mentions', 'Document templates', 'Export to PDF and Markdown']),
        _h(2, 'Later'),
        _ul(['Workspaces and teams', 'Public read-only links']),
    ],
    'Meeting Notes - Q4 Planning': lambda: [
        _h(1, 'Q4 planning'),
        _p('Attendees: Alice, Bob'),
        _h(2, 'Decisions'),
        _ul(['Freeze features on Nov 20', 'Hire one more backend engineer'], ordered=True),
        _h(2, 'Action items'),
        _ul(['Alice: draft the hiring brief', 'Bob: load-test the WebSocket layer']),
    ],
    'API Documentation': lambda: [
        _h(1, 'API reference'),
        _p('All endpoints live under /api and use session authentication with CSRF.'),
        _h(2, 'Documents'),
        _ul([
            'GET /api/documents/ lists documents you own or that are shared with you.',
            'POST /api/documents/ creates a document.',
            'POST /api/documents/{id}/share/ grants editor or viewer access.',
        ]),
        _h(2, 'Realtime'),
        _p('Connect to /ws/docs/{id}/ and speak the y-protocols sync protocol.'),
    ],
    'Technical Architecture Overview': lambda: [
        _h(1, 'Architecture'),
        _ul([
            'React + TipTap editor bound to a Yjs document',
            'Django Channels consumer per document room',
            'pycrdt keeps the authoritative server copy',
            'Snapshots plus an operation log in the database',
        ]),
    ],
}
