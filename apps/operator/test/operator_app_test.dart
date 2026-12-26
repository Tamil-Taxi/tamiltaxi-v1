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
import 'package:tamiltaxi_operator/app.dart';
import 'package:tamiltaxi_operator/data/models.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

const _shot = ValueKey('shot');

String _day(int fromToday) {
  final n = DateTime.now();
  return DateTime.utc(n.year, n.month, n.day + fromToday).toIso8601String();
}

Map<String, Object?> _doc(String type, {String status = 'VERIFIED', String? expiresOn}) => {
  'type': type,
  'status': status,
  'expiresOn': expiresOn,
};

Map<String, Object?> _link(
  String id, {
  required String name,
  String status = 'APPROVED',
  bool isOnline = false,
  bool isOnTrip = false,
  String plate = 'TN 37 AB 1234',
  int total = 0,
  int rides = 0,
  List<Object>? documents,
}) => {
  'linkId': 'l-$id',
  'phone': '+919876543210',
  'invitedAt': '2026-12-20T05:00:00.000Z',
  'acceptedAt': '2026-12-20T06:00:00.000Z',
  'driver': {
    'id': id,
    'name': name,
    'status': status,
    'isOnline': isOnline,
    'isOnTrip': isOnTrip,
    'blockedUntil': null,
    'rating': 4.8,
    'vehicleKind': 'SEDAN',
    'vehicleModel': 'Maruti Dzire',
    'vehicleColor': 'White',
    'plate': plate,
    'location': isOnline
        ? {'lat': 11.01, 'lng': 76.95, 'at': DateTime.now().millisecondsSinceEpoch, 'heading': 90}
        : null,
    'documents': documents ?? [_doc('VEHICLE_RC'), _doc('INSURANCE', expiresOn: _day(200))],
    'total': total,
    'rides': rides,
    'km': 42.5,
    'onlineHours': 3.5,
  },
};

const _invite = {
  'linkId': 'l-open',
  'phone': '+919000000009',
  'invitedAt': '2026-12-26T05:00:00.000Z',
  'acceptedAt': null,
  'driver': null,
};

/// The operator API as far as the app uses it; [sent] keeps every change.
class _Server {
  _Server({this.name = 'Raja Travels'});
  String? name;
  bool isExpired = false;
  final List<(String, Object?)> sent = [];
  final List<String> periods = [];
  List<Object> links = [
    _link(
      'd1',
      name: 'Kumar Raj',
      isOnline: true,
      isOnTrip: true,
      total: 2450,
      rides: 9,
      documents: [
        _doc('VEHICLE_RC'),
        _doc('INSURANCE', expiresOn: _day(5)),
        _doc('DRIVING_LICENCE', expiresOn: _day(-1)),
      ],
    ),
    _link('d2', name: 'Selvam', total: 1200, rides: 4),
    _link('d3', name: 'Mani', plate: 'TN 66 Z 9876', isOnline: true, total: 800, rides: 3),
    _invite,
  ];

  Future<http.Response> handle(http.Request r) async {
    final path = r.url.path.replaceFirst('/v1', '');
    final body = r.body.isEmpty ? null : jsonDecode(r.body);
    if (r.method != 'GET') sent.add(('${r.method} $path', body));
    if (isExpired) return _json({'message': 'Unauthorized'}, 401);
    switch ('${r.method} $path') {
      case 'POST /auth/verify':
        return (body as Map)['code'] == '123456'
            ? _json({'accessToken': 'tok'})
            : _json({'message': 'Wrong code'}, 400);
      case 'PUT /operator':
        name = (body as Map)['name'] as String;
      case 'POST /operator/invites' when (body as Map)['phone'] == '+919876543210':
        return _json({'message': 'You already invited this number'}, 409);
      case 'DELETE /operator/links/l-open':
        links = links.where((l) => l != _invite).toList();
        return http.Response('', 204);
    }
    if (path == '/operator/drivers') periods.add(r.url.queryParameters['period']!);
    return switch (path) {
      '/operator' => _json({
        'operator': name == null ? null : {'name': name, 'phone': '+919000000001'},
      }),
      '/operator/drivers' => _json({'items': links}),
      '/operator/drivers/d1/earnings' => _json({
        'period': r.url.queryParameters['period'],
        'total': 2450,
        'rides': 9,
        'onlineHours': 3.5,
        'rating': 4.8,
        'bars': [
          {'label': 'Mon', 'amount': 1450, 'rides': 5},
          {'label': 'Tue', 'amount': 0, 'rides': 0},
          {'label': 'Wed', 'amount': 1000, 'rides': 4},
        ],
        'trips': [
          {
            'id': 't1',
            'at': '2026-12-26T05:00:00.000Z',
            'from': 'Gandhipuram Central Bus Stand',
            'to': 'Coimbatore International Airport',
            'fare': 410,
            'paymentMode': 'CASH',
            'distanceKm': 12.4,
            'durationMin': 31,
            'isDelivery': false,
            'isMeter': false,
          },
        ],
      }),
      _ => _json({}),
    };
  }

  static http.Response _json(Object? body, [int status = 200]) =>
      http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});
}

Future<void> _pump(WidgetTester tester, _Server server, {bool isSignedIn = true}) async {
  TtMap.tilesEnabled = false;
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
      child: const RepaintBoundary(key: _shot, child: OperatorApp()),
    ),
  );
  await _settle(tester);
}

/// Not pumpAndSettle: loading shimmers never settle.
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
      if (image is! NetworkImage) await precacheImage(image, e);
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

Future<void> _tab(WidgetTester tester, String label) =>
    _tap(tester, find.descendant(of: find.byType(TtBottomNav), matching: find.text(label)));

void main() {
  test('alerts: the most urgent first, documents by their last day', () {
    List<String> titles(List<Map<String, Object?>> documents, {String status = 'APPROVED'}) => [
      for (final a in alertsOf([
        DriverLink.fromJson(_link('d', name: 'K', status: status, documents: documents)),
        DriverLink.fromJson(_invite),
      ], DateTime(2026, 12, 26, 23)))
        a.title,
    ];
    expect(
      titles([
        _doc('INSURANCE', expiresOn: '2027-01-25T00:00:00.000Z'),
        _doc('VEHICLE_RC', expiresOn: '2027-01-26T00:00:00.000Z'),
        _doc('DRIVING_LICENCE', expiresOn: '2026-12-25T00:00:00.000Z'),
        _doc('AADHAAR', status: 'REJECTED'),
      ]),
      ['Driving licence expired', 'Aadhaar rejected', 'Insurance ends in 30 days', 'Invite not accepted yet'],
    );
    expect(titles([_doc('INSURANCE', expiresOn: '2026-12-26T00:00:00.000Z')]).first, 'Insurance ends today');
    expect(titles([_doc('INSURANCE', status: 'UNDER_REVIEW')]), ['Invite not accepted yet']);
    expect(titles([], status: 'ON_HOLD').first, 'Account on hold');
  });

  testWidgets('signs in with the code, gives a name, then invites the first driver', (tester) async {
    final server = _Server(name: null)..links = [];
    await _pump(tester, server, isSignedIn: false);
    await _save(tester, '1-sign-in');
    await _tap(tester, find.text('Get code'));
    expect(find.text('Enter a valid 10-digit mobile number'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '9000000001');
    await _tap(tester, find.text('Get code'));
    expect(server.sent.single.$2, {'phone': '+919000000001', 'app': 'operator'});
    await _save(tester, '2-code');
    await tester.enterText(find.byType(EditableText).first, '111111');
    await _settle(tester);
    expect(find.text('Wrong code'), findsOneWidget);
    await tester.enterText(find.byType(EditableText).first, '123456');
    await _settle(tester);
    expect(server.sent.last.$2, {'phone': '+919000000001', 'code': '123456', 'app': 'operator'});

    expect(find.text("What's your name?"), findsOneWidget);
    await tester.enterText(find.byType(TextField), ' Raja Travels ');
    await _settle(tester);
    await _tap(tester, find.text('Continue'));
    expect(server.name, 'Raja Travels');

    await _save(tester, '3-home-empty');
    await _tap(tester, find.text('Invite a driver'));
    await tester.enterText(find.byType(TextField), '9876543210');
    await _tap(tester, find.text('Send invite'));
    expect(find.text('You already invited this number'), findsOneWidget);
    await _save(tester, '4-invite');
    await tester.enterText(find.byType(TextField), '9000000009');
    await _tap(tester, find.text('Send invite'));
    expect(server.sent.last.$2, {'phone': '+919000000009'});
    expect(find.text('Send invite'), findsNothing);
    await tester.pump(const Duration(seconds: 40));
  });

  testWidgets('Home adds up the drivers for the chosen time and loads again on its own', (tester) async {
    final server = _Server();
    await _pump(tester, server);
    expect(find.text('₹4,450'), findsOneWidget);
    expect(find.text('2 things need attention'), findsOneWidget);
    await _save(tester, '5-home');
    await _tap(tester, find.text('7 days'));
    expect(server.periods, ['today', 'week']);
    await tester.pump(const Duration(seconds: 31));
    await _settle(tester);
    expect(server.periods, ['today', 'week', 'week']);
  });

  testWidgets('the tabs: map, shared cars, invites and alerts', (tester) async {
    final server = _Server();
    await _pump(tester, server);
    await _tab(tester, 'Map');
    // The two online drivers only.
    expect(find.text('Mani'), findsOneWidget);
    expect(tester.widget<TtMap>(find.byType(TtMap)).vehicles, hasLength(2));
    await _save(tester, '6-map');

    await _tab(tester, 'Cars');
    expect(find.byType(NumberPlate), findsNWidgets(2));
    expect(find.text('₹3,650'), findsOneWidget);
    await _save(tester, '7-cars');

    await _tab(tester, 'Alerts');
    expect(find.text('Driving licence expired'), findsOneWidget);
    expect(find.text('Insurance ends in 5 days'), findsOneWidget);
    await _save(tester, '8-alerts');

    await _tab(tester, 'Drivers');
    await _save(tester, '9-drivers');
    await _tap(tester, find.text('Withdraw'));
    await _tap(tester, find.text('Withdraw').last);
    expect(server.sent.single.$1, 'DELETE /operator/links/l-open');
    expect(find.text('Invite sent'), findsNothing);
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('a driver: accounts, trips, documents, and removing them', (tester) async {
    final server = _Server();
    await _pump(tester, server);
    await tester.drag(find.byType(Scrollable).last, const Offset(0, -300));
    await _settle(tester);
    await _tap(tester, find.text('Kumar Raj'));
    expect(find.textContaining('Gandhipuram'), findsOneWidget);
    await _save(tester, '10-driver');
    await _tap(tester, find.text('4 weeks'));
    expect(find.text('Mon'), findsOneWidget);
    await _save(tester, '11-driver-month');
    await tester.scrollUntilVisible(find.text('Remove driver'), 300, scrollable: find.byType(Scrollable).last);
    await _settle(tester);
    expect(find.text('Expired'), findsOneWidget);
    await _save(tester, '12-driver-documents');
    await _tap(tester, find.text('Remove driver'));
    await _tap(tester, find.text('Remove'));
    expect(server.sent.single.$1, 'DELETE /operator/links/l-d1');
    expect(find.text('Remove driver'), findsNothing);
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('a rejected session goes back to sign-in', (tester) async {
    final server = _Server();
    await _pump(tester, server);
    await _tap(tester, find.byTooltip('Account'));
    await _save(tester, '13-account');
    await tester.pageBack();
    await _settle(tester);
    // From a screen above the tabs too.
    await tester.drag(find.byType(Scrollable).last, const Offset(0, -300));
    await _settle(tester);
    await _tap(tester, find.text('Kumar Raj'));
    server.isExpired = true;
    await tester.pump(const Duration(seconds: 31));
    await _settle(tester);
    expect(find.text('Get code'), findsOneWidget);
  });
}
