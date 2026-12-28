// An admin approves a driver while their app is open: whatever way the app finds out (coming back to it, Home's own
// check, D-07's Check status), Home drops "under review" and opens Go online. The socket and pushes may be missed.
import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:tamiltaxi_driver/features/home/d13_home_screen.dart';
import 'package:tamiltaxi_driver/router/routes.dart';
import 'package:tamiltaxi_driver/state/registration.dart';

import 'support/harness.dart';
import 'support/live_fakes.dart';

const _signedIn = {'tamiltaxi.accessToken': 'token', 'tamiltaxi.driverId': 'd1'};

class _Api {
  bool approved = false;
  bool up = true;

  MockClient get client => MockClient((req) async {
        http.Response json(Object body, [int status = 200]) =>
            http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});
        if (!up) return json({'message': 'Server is busy'}, 503);
        final doc = approved ? 'VERIFIED' : 'UNDER_REVIEW';
        return switch (req.url.path) {
          '/v1/drivers/me' => json({
              'id': 'd1',
              'status': approved ? 'APPROVED' : 'PENDING',
              'vehicleKind': 'BIKE',
              'vehicleModel': 'Splendor',
              'vehicleColor': 'Black',
              'plate': 'TN 37 AB 4521',
              if (approved) 'photoFile': 'p.jpg' else 'pendingPhotoFile': 'p.jpg',
              'user': {'name': 'Anbu R', 'phone': '+919843012345'},
            }),
          '/v1/drivers/me/documents' => json([
              for (final t in ['VEHICLE_RC', 'INSURANCE', 'DRIVING_LICENCE', 'AADHAAR']) {'type': t, 'status': doc},
            ]),
          '/v1/kyc/me' => json({'isRequired': true, 'status': approved ? 'APPROVED' : 'IN_REVIEW'}),
          _ => json({'message': 'Not here'}, 404),
        };
      });
}

Future<void> _advance(WidgetTester tester, Duration total) async {
  for (var t = Duration.zero; t < total; t += const Duration(milliseconds: 500)) {
    await tester.pump(const Duration(milliseconds: 500));
  }
}

void main() {
  late _Api api;

  Future<dynamic> home(WidgetTester tester) async {
    final rig = await LiveRig.create(prefs: _signedIn, client: api.client, approval: null);
    final container = await pumpRoute(tester, Routes.home, overrides: rig.overrides);
    await _advance(tester, const Duration(seconds: 1));
    expect(container.read(driverApprovalProvider).value, DriverApproval.pending);
    return container;
  }

  setUp(() => api = _Api());

  testWidgets('coming back to the app', (tester) async {
    final container = await home(tester);
    api.approved = true;
    for (final s in [AppLifecycleState.inactive, AppLifecycleState.hidden, AppLifecycleState.paused]) {
      tester.binding.handleAppLifecycleStateChanged(s);
    }
    for (final s in [AppLifecycleState.hidden, AppLifecycleState.inactive, AppLifecycleState.resumed]) {
      tester.binding.handleAppLifecycleStateChanged(s);
    }
    await _advance(tester, const Duration(seconds: 1));
    expect(container.read(driverApprovalProvider).value, DriverApproval.approved);
    expect(find.text('Documents under review'), findsNothing);
    await closeApp(tester, container);
  });

  testWidgets('Home left open, after a failed check too', (tester) async {
    final container = await home(tester);
    api.up = false;
    await _advance(tester, const Duration(seconds: 31));
    expect(container.read(driverApprovalProvider).value, DriverApproval.pending);
    api
      ..up = true
      ..approved = true;
    await _advance(tester, const Duration(seconds: 31));
    expect(container.read(driverApprovalProvider).value, DriverApproval.approved);
    await closeApp(tester, container);
  });

  testWidgets("D-07 Check status: approved there means approved on Home", (tester) async {
    final container = await home(tester);
    GoRouter.of(tester.element(find.byType(D13HomeScreen))).push(Routes.documents);
    await _advance(tester, const Duration(seconds: 2));
    api.approved = true;
    await tester.tap(find.text('Check status'));
    await _advance(tester, const Duration(seconds: 2));
    expect(find.text('Check status'), findsNothing);
    expect(find.byType(D13HomeScreen), findsOneWidget);
    expect(container.read(driverApprovalProvider).value, DriverApproval.approved);
    await closeApp(tester, container);
  });
}
