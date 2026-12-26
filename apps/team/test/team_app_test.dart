import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_team/app.dart';
import 'package:tamiltaxi_team/data/models.dart' show Staff;
import 'package:tamiltaxi_team/features/send_screen.dart' show nextAt;

const _shot = ValueKey('shot');

Map<String, Object?> _doc(String type, String status) => {
  'type': type,
  'status': status,
  'fileUrl': status == 'NOT_UPLOADED' ? null : '$type.jpg',
};

Map<String, Object?> _driver({String rc = 'UNDER_REVIEW', String licence = 'VERIFIED', bool isReady = false}) => {
  'id': 'd1',
  'status': 'PENDING',
  'vehicleKind': 'SEDAN',
  'vehicleModel': 'Maruti Dzire',
  'plate': 'TN 37 AB 1234',
  'isOnline': false,
  'rating': 5,
  'ridesCount': 0,
  'photoFile': null,
  'pendingPhotoFile': null,
  'createdAt': '2026-12-20T05:00:00.000Z',
  'updatedAt': '2026-12-25T05:00:00.000Z',
  'user': {'id': 'u1', 'name': 'Kumar Raj', 'phone': '+919876543210'},
  'documents': [
    _doc('VEHICLE_RC', rc),
    _doc('INSURANCE', 'VERIFIED'),
    _doc('DRIVING_LICENCE', licence),
    _doc('AADHAAR', 'VERIFIED'),
  ],
  'checklist': {'checks': <Object>[], 'isReady': isReady, 'isRejected': false},
};

final _sos = {
  'id': 's1',
  'status': 'OPEN',
  'role': 'PASSENGER',
  'source': 'BUTTON',
  'note': null,
  'lat': 11.01,
  'lng': 76.95,
  'createdAt': '2026-12-26T05:00:00.000Z',
  'tripId': 't1',
  'user': {'id': 'u2', 'name': 'Priya', 'phone': '+919000000002'},
  'trip': {
    'pickupName': 'Gandhipuram',
    'dropName': 'Race Course',
    'passenger': {'name': 'Priya', 'phone': '+919000000002'},
    'driver': {
      'id': 'd1',
      'plate': 'TN 37 AB 1234',
      'user': {'name': 'Kumar Raj', 'phone': '+919876543210'},
    },
  },
};

final _ticket = {
  'id': 'k1',
  'topic': 'Lost item',
  'description': 'I left my bag in the cab',
  'status': 'OPEN',
  'createdAt': '2026-12-26T05:00:00.000Z',
  'user': {'name': 'Priya', 'phone': '+919000000002', 'role': 'PASSENGER'},
};

final _trip = {
  'id': 't1abcdef',
  'status': 'COMPLETED',
  'kind': 'RIDE',
  'vehicleKind': 'AUTO',
  'pickupName': 'Gandhipuram',
  'dropName': 'Race Course',
  'fareTotal': 110,
  'distanceKm': 4.2,
  'createdAt': '2026-12-26T05:00:00.000Z',
  'passenger': {'name': 'Priya', 'phone': '+919000000002'},
  'driver': {
    'id': 'd1',
    'plate': 'TN 37 AB 1234',
    'user': {'name': 'Kumar Raj', 'phone': '+919876543210'},
  },
};

/// The admin API as far as the app uses it; [sent] keeps every change.
class _Server {
  _Server({this.level = 'OWNER', this.permissions = const []});
  final String level;
  final List<String> permissions;
  final List<(String, Object?)> sent = [];
  Map<String, Object?> driver = _driver();
  bool isExpired = false;

  /// Driver notifications fail.
  bool isDriverSendBroken = false;

  Future<http.Response> handle(http.Request r) async {
    final path = r.url.path.replaceFirst('/v1', '');
    if (r.method != 'GET') sent.add(('${r.method} $path', r.body.isEmpty ? null : jsonDecode(r.body)));
    if (path == '/auth/admin/login') {
      return jsonDecode(r.body)['password'] == 'right'
          ? _json({'accessToken': 'tok'})
          : _json({'message': 'Wrong email or password'}, 401);
    }
    if (isExpired) return _json({'message': 'Unauthorized'}, 401);
    Object page(Object item) => {
      'items': [item],
      'total': 1,
      'page': 1,
      'pageSize': 20,
    };
    if (isDriverSendBroken && r.method == 'POST' && jsonDecode(r.body)['app'] == 'DRIVER') {
      return _json({'message': 'Server busy'}, 500);
    }
    return switch (path) {
      '/admin/campaigns' when r.method == 'GET' => _json([
        {
          'id': 'c1',
          'title': 'Busy evening ahead',
          'body': 'Many riders are looking for a cab',
          'app': 'DRIVER',
          'target': 'HOME',
          'status': 'SCHEDULED',
          'sendAt': '2027-01-05T11:30:00.000Z',
          'sentAt': null,
        },
        {
          'id': 'c2',
          'title': 'Weekend plans?',
          'body': 'Book an outstation trip',
          'app': 'PASSENGER',
          'target': 'OUTSTATION',
          'status': 'SENT',
          'sendAt': '2026-12-25T11:30:00.000Z',
          'sentAt': '2026-12-25T11:30:00.000Z',
        },
      ]),
      '/admin/me' => _json({
        'id': 'a',
        'name': 'Siva',
        'phone': '+919000000001',
        'email': 'a@b.c',
        'adminLevel': level,
        'permissions': permissions,
        'role': null,
      }),
      '/admin/stats' => _json({
        'drivers': {'online': 12, 'approved': 98},
        'trips': {
          'today': 31,
          'active': 4,
          'completedToday': 22,
          'cancelledToday': 3,
          'missedToday': 2,
          'faresToday': 4210,
        },
        'openTickets': 1,
      }),
      '/admin/approvals' => _json({
        ...page(driver) as Map<String, Object?>,
        'counts': {'ready': 0, 'documents': 1, 'identity': 0, 'driver': 5, 'photos': 0},
      }),
      '/admin/drivers' => _json(page(driver)),
      '/admin/drivers/d1' => _json(driver),
      '/admin/trips' => _json(page(_trip)),
      '/admin/trips/t1abcdef' => _json(_trip),
      '/admin/tickets' => _json(page(_ticket)),
      '/admin/sos' => _json({...page(_sos) as Map<String, Object?>, 'open': 1}),
      _ => _json({}),
    };
  }

  static http.Response _json(Object? body, [int status = 200]) =>
      http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});
}

Future<void> _pump(WidgetTester tester, _Server server, {bool isSignedIn = true}) async {
  GoogleFonts.config.allowRuntimeFetching = false;
  final icons = FontLoader('packages/material_symbols_icons/MaterialSymbolsRounded')
    ..addFont(rootBundle.load('packages/material_symbols_icons/lib/fonts/MaterialSymbolsRounded.ttf'));
  await icons.load();
  // A small phone: overflows fail the test.
  tester.view.physicalSize = const Size(720, 1440);
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  SharedPreferences.setMockInitialValues({if (isSignedIn) 'tamiltaxi.accessToken': 'tok'});
  final api = ApiClient(
    baseUrl: 'https://api.test/v1',
    session: await ApiSession.load(),
    client: MockClient(server.handle),
  );
  await tester.pumpWidget(
    ProviderScope(
      retry: apiRetry,
      overrides: [apiClientProvider.overrideWithValue(api)],
      child: const RepaintBoundary(key: _shot, child: TeamApp()),
    ),
  );
  await _settle(tester);
}

/// Not pumpAndSettle: loading shimmers and the picture's spinner never settle.
Future<void> _settle(WidgetTester tester) async {
  await tester.runAsync(() => GoogleFonts.pendingFonts());
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

/// `--dart-define=SHOTS=<folder>` saves what is on screen, to look at.
Future<void> _save(WidgetTester tester, String name) async {
  const dir = String.fromEnvironment('SHOTS');
  if (dir.isEmpty) return;
  await tester.runAsync(() async {
    for (final e in find.byType(Image).evaluate()) {
      final image = (e.widget as Image).image;
      if (image is AssetImage) await precacheImage(image, e);
    }
  });
  await tester.pump();
  await tester.runAsync(() async {
    final image = await tester.firstRenderObject<RenderRepaintBoundary>(find.byKey(_shot)).toImage(pixelRatio: 2);
    final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
    File('$dir/$name.png').writeAsBytesSync(bytes!.buffer.asUint8List());
  });
}

Future<void> _tap(WidgetTester tester, Finder finder) async {
  await tester.tap(finder);
  await _settle(tester);
}

void main() {
  test('permissions work as in the API', () {
    Staff staff(String level, List<String> p) => Staff.fromJson({'adminLevel': level, 'permissions': p});
    expect(staff('OWNER', []).can('drivers.manage'), isTrue);
    expect(staff('SUPPORT', ['drivers.manage']).can('drivers.view'), isTrue);
    expect(staff('SUPPORT', ['drivers.view']).can('drivers.manage'), isFalse);
    expect(staff('SUPPORT', []).can('trips.view'), isFalse);
  });

  testWidgets('signs in, and says when the password is wrong', (tester) async {
    await _pump(tester, _Server(), isSignedIn: false);
    await _save(tester, '1-sign-in');
    await tester.enterText(find.byKey(const ValueKey('email')), 'a@b.c');
    await tester.enterText(find.byKey(const ValueKey('password')), 'wrong');
    await _tap(tester, find.text('Sign in'));
    expect(find.text('Wrong email or password'), findsOneWidget);
    await tester.enterText(find.byKey(const ValueKey('password')), 'right');
    await _tap(tester, find.text('Sign in'));
    expect(find.text('Hi Siva'), findsOneWidget);
    expect(find.text('1 SOS needs help now'), findsOneWidget);
    await _save(tester, '2-home');
  });

  testWidgets('verifies a document from the queue, then approves the driver', (tester) async {
    final server = _Server();
    await _pump(tester, server);
    await _tap(tester, find.text('Documents to verify'));
    expect(find.textContaining('Vehicle RC'), findsOneWidget);
    await _save(tester, '3-verify');
    await _tap(tester, find.text('Kumar Raj'));
    await _save(tester, '4-driver');
    await _tap(tester, find.text('Review 1 upload'));
    await _save(tester, '5-review');
    await _tap(tester, find.text('Verify'));
    await _save(tester, '6-valid-until');
    server.driver = _driver(rc: 'VERIFIED', isReady: true);
    await _tap(tester, find.text('Verify without a date'));
    expect(
      [server.sent.single.$1, server.sent.single.$2],
      [
        'POST /admin/drivers/d1/documents/VEHICLE_RC',
        {'status': 'VERIFIED'},
      ],
    );
    await _tap(tester, find.text('Approve driver'));
    await _tap(tester, find.text('Approve'));
    expect(
      [server.sent.last.$1, server.sent.last.$2],
      [
        'PATCH /admin/drivers/d1',
        {'status': 'APPROVED'},
      ],
    );
  });

  testWidgets('rejects with the reason and moves to the next waiting document', (tester) async {
    final server = _Server()..driver = _driver(licence: 'UNDER_REVIEW');
    await _pump(tester, server);
    await _tap(tester, find.text('Drivers'));
    await _save(tester, '7-drivers');
    await _tap(tester, find.text('Kumar Raj'));
    await _tap(tester, find.text('Review 2 uploads'));
    expect(find.textContaining('Name on the account'), findsOneWidget, reason: 'the licence comes first');
    await _tap(tester, find.text('Reject'));
    await _save(tester, '8-reject');
    await _tap(tester, find.text('Cut off: show all 4 corners'));
    await _tap(tester, find.text('Reject').last);
    expect(
      [server.sent.single.$1, server.sent.single.$2],
      [
        'POST /admin/drivers/d1/documents/DRIVING_LICENCE',
        {'status': 'REJECTED', 'reason': 'Cut off: show all 4 corners'},
      ],
    );
    expect(find.textContaining('Name on the account'), findsNothing, reason: 'the RC is next');
    expect(find.text('Verify'), findsOneWidget);
  });

  testWidgets('answers a ticket and takes an SOS', (tester) async {
    final server = _Server();
    await _pump(tester, server);
    await _tap(tester, find.text('Support'));
    await _tap(tester, find.text('Lost item'));
    await tester.enterText(find.byType(TextField), 'We called the driver');
    await tester.pump();
    await _save(tester, '9-ticket');
    await tester.ensureVisible(find.text('Resolve'));
    await _tap(tester, find.text('Resolve'));
    expect(
      [server.sent.single.$1, server.sent.single.$2],
      [
        'PATCH /admin/tickets/k1',
        {'status': 'RESOLVED', 'message': 'We called the driver'},
      ],
    );
    await _tap(tester, find.text('SOS'));
    await _save(tester, '10-sos');
    await _tap(tester, find.text("I'm handling it"));
    expect(server.sent.last.$1, 'POST /admin/sos/s1/ack');
  });

  test('a morning or evening time is today, or tomorrow once it has passed', () {
    expect(nextAt(8, DateTime(2026, 12, 31, 7)), DateTime(2026, 12, 31, 8));
    expect(nextAt(8, DateTime(2026, 12, 31, 8)), DateTime(2027, 1, 1, 8));
    expect(nextAt(17, DateTime(2026, 12, 31, 9)), DateTime(2026, 12, 31, 17));
  });

  testWidgets('sends a notification to both apps; a failed one is tried again for that app only', (tester) async {
    final server = _Server()..isDriverSendBroken = true;
    await _pump(tester, server);
    await _tap(tester, find.text('Send a notification'));
    await _tap(tester, find.text('Both'));
    await tester.enterText(find.byKey(const ValueKey('title')), 'Hello');
    await tester.enterText(find.byKey(const ValueKey('body')), 'Good morning');
    await tester.pump();
    Future<void> send() async {
      await tester.ensureVisible(find.text('Send now'));
      await _tap(tester, find.text('Send now'));
      expect(
        find.text("Send to every driver now?").evaluate().length +
            find.text('Send to every rider and every driver now?').evaluate().length,
        1,
      );
      await _tap(tester, find.text('Send now').last);
    }

    await send();
    expect([for (final s in server.sent) (s.$2! as Map)['app']], ['PASSENGER', 'DRIVER']);
    server
      ..isDriverSendBroken = false
      ..sent.clear();
    await send();
    expect(server.sent.single.$1, 'POST /admin/campaigns');
    expect(server.sent.single.$2, {'title': 'Hello', 'body': 'Good morning', 'app': 'DRIVER', 'target': 'HOME'});
  });

  testWidgets('schedules a ready message, uses an old one again and cancels a planned one', (tester) async {
    final server = _Server();
    await _pump(tester, server);
    await _tap(tester, find.text('Send a notification'));
    await _save(tester, '12-send');
    await _tap(tester, find.text('Drivers, evening'));
    await _save(tester, '13-send-filled');
    await tester.ensureVisible(find.text('Schedule'));
    await _tap(tester, find.text('Schedule'));
    await _save(tester, '14-send-confirm');
    await _tap(tester, find.text('Schedule').last);
    final sent = server.sent.single.$2! as Map;
    expect(sent['app'], 'DRIVER');
    final at = DateTime.parse(sent['sendAt'] as String).toLocal();
    expect(at.hour, 17);
    expect(at.isAfter(DateTime.now()), isTrue);

    // The "Scheduled" message covers the buttons for a while.
    await tester.pump(const Duration(seconds: 6));
    await _settle(tester);
    await tester.ensureVisible(find.text('Use again').last);
    await _save(tester, '15-send-list');
    await _tap(tester, find.text('Use again').last);
    expect(find.widgetWithText(TextField, 'Weekend plans?'), findsOneWidget);
    await tester.ensureVisible(find.text('Cancel'));
    await _tap(tester, find.text('Cancel'));
    await _tap(tester, find.text('Cancel it'));
    expect(server.sent.last.$1, 'POST /admin/campaigns/c1/cancel');
  });

  testWidgets('shows only what the role may see', (tester) async {
    await _pump(tester, _Server(level: 'SUPPORT', permissions: ['trips.view']));
    expect(find.text('Trips'), findsOneWidget);
    expect(find.text('Verify'), findsNothing);
    expect(find.text('Support'), findsNothing);
    expect(find.text('Documents to verify'), findsNothing);
    expect(find.text('Send a notification'), findsNothing);
    await _tap(tester, find.text('Trips'));
    await _tap(tester, find.textContaining('Gandhipuram'));
    expect(find.text('Kumar Raj'), findsOneWidget);
    await _save(tester, '11-trip');
  });

  testWidgets('an expired sign-in comes back to the sign-in screen from any screen', (tester) async {
    final server = _Server();
    await _pump(tester, server);
    await _tap(tester, find.text('Drivers'));
    server.isExpired = true;
    await _tap(tester, find.text('Kumar Raj'));
    expect(find.text('Team sign in'), findsOneWidget);
  });
}
