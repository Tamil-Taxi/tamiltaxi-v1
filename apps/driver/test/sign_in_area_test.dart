// D-03a asks for a login code only with the phone's location, and says so when the API answers that Tamil Taxi doesn't
// run there.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:tamiltaxi_driver/router/routes.dart';
import 'package:tamiltaxi_driver/state/driver_location.dart';

import 'support/harness.dart';
import 'support/live_fakes.dart';

void main() {
  late List<Map<String, dynamic>> sent;

  MockClient client({required bool served}) => MockClient((req) async {
        const headers = {'content-type': 'application/json'};
        if (req.url.path.endsWith('/cities')) {
          return http.Response('[{"id":"c1","name":"Coimbatore","state":"Tamil Nadu","centerLat":11.0,"centerLng":76.9}]', 200, headers: headers);
        }
        if (!req.url.path.endsWith('/auth/otp')) return http.Response('{"message":"Not here"}', 404, headers: headers);
        sent.add(jsonDecode(req.body) as Map<String, dynamic>);
        return served
            ? http.Response('{"expiresInSeconds":300}', 200, headers: headers)
            : http.Response('{"message":"Tamil Taxi isn\'t running in your area yet","code":"OUTSIDE_SERVICE_AREA"}', 403, headers: headers);
      });

  Future<void> sendOtp(WidgetTester tester, LiveRig rig) async {
    await pumpRoute(tester, Routes.phone(signup: true), overrides: rig.overrides);
    await tester.enterText(find.byType(EditableText), '9876543210');
    await tester.pump();
    await tester.tap(find.text('Send OTP'));
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  Future<void> end(WidgetTester tester) async {
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
  }

  setUp(() => sent = []);

  testWidgets('in the area: the code is asked for with the position', (tester) async {
    await sendOtp(tester, await LiveRig.create(client: client(served: true)));
    expect(sent.single, containsPair('lat', isA<double>()));
    expect(sent.single, containsPair('app', 'driver'));
    expect(find.text('Verify OTP'), findsOneWidget);
    await end(tester);
  });

  testWidgets('outside: a message with the cities, and no OTP page', (tester) async {
    await sendOtp(tester, await LiveRig.create(client: client(served: false)));
    expect(find.text("Tamil Taxi isn't running in your area yet"), findsOneWidget);
    expect(find.text('Now running in: Coimbatore'), findsOneWidget);
    expect(find.text('Verify OTP'), findsNothing);
    await end(tester);
  });

  testWidgets('location refused: no code is asked for', (tester) async {
    final rig = await LiveRig.create(client: client(served: true));
    rig.locator.accessResult = LocationAccess.denied;
    await sendOtp(tester, rig);
    expect(sent, isEmpty);
    expect(find.text('Allow location to continue'), findsOneWidget);
    await end(tester);
  });
}
