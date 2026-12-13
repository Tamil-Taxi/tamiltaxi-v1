// Drivers who signed up before driver app 0.1.6 are asked once on Home for their date of birth and the vehicle's make,
// year and fuel: Add now opens the form, Later closes it for good; drivers who gave everything are never asked.
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_driver/features/account/vehicle_edit_screen.dart';
import 'package:tamiltaxi_driver/router/routes.dart';

import 'support/harness.dart';
import 'support/live_fakes.dart';

const _signedIn = {'tamiltaxi.accessToken': 'token', 'tamiltaxi.driverId': 'd1'};

MockClient _client({required bool complete}) => MockClient((req) async {
      if (req.url.path == '/v1/drivers/me') {
        return http.Response(
          jsonEncode({
            'id': 'd1',
            'status': 'APPROVED',
            'vehicleKind': 'SCOOTY',
            'vehicleModel': 'Honda Activa',
            'vehicleColor': 'Grey',
            'plate': 'TN 37 AB 4521',
            'upiId': 'anbu@okaxis',
            'user': {'name': 'Anbu R', 'phone': '+919843012345', if (complete) 'dateOfBirth': '1990-05-20'},
            if (complete) 'vehicle': {'make': 'Honda', 'model': 'Activa 6G', 'year': 2022, 'fuel': 'PETROL'},
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      }
      return http.Response('{"message":"Not here"}', 404, headers: {'content-type': 'application/json'});
    });

Future<void> _advance(WidgetTester tester) async {
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

void main() {
  testWidgets('asked once: Later closes it and it is not asked again', (tester) async {
    var rig = await LiveRig.create(prefs: _signedIn, client: _client(complete: false));
    var container = await pumpRoute(tester, Routes.home, overrides: rig.overrides);
    await _advance(tester);
    expect(find.text('Add a few details'), findsOneWidget);
    expect(find.text('To add'), findsNWidgets(4), reason: 'birthday, make, year and fuel are all missing');
    await tester.tap(find.text('Later'));
    await _advance(tester);
    expect(find.text('Add a few details'), findsNothing);
    final asked = (await SharedPreferences.getInstance()).getBool('tamiltaxi.driver.askedDetails.d1');
    await closeApp(tester, container);
    expect(asked, isTrue);

    // Next time Home opens (same phone): not asked again.
    rig = await LiveRig.create(prefs: {..._signedIn, 'tamiltaxi.driver.askedDetails.d1': true}, client: _client(complete: false));
    container = await pumpRoute(tester, Routes.home, overrides: rig.overrides);
    await _advance(tester);
    expect(find.text('Add a few details'), findsNothing);
    await closeApp(tester, container);
  });

  testWidgets('Add now opens the form with the date of birth', (tester) async {
    final rig = await LiveRig.create(prefs: _signedIn, client: _client(complete: false));
    final container = await pumpRoute(tester, Routes.home, overrides: rig.overrides);
    await _advance(tester);
    await tester.tap(find.text('Add now'));
    await _advance(tester);
    expect(find.byType(VehicleEditScreen), findsOneWidget);
    expect(find.text('Date of birth'), findsOneWidget);
    expect(find.text('Honda'), findsOneWidget, reason: '"Honda Activa" starts the make as Honda');
    await closeApp(tester, container);
  });

  testWidgets('everything given: never asked', (tester) async {
    final rig = await LiveRig.create(prefs: _signedIn, client: _client(complete: true));
    final container = await pumpRoute(tester, Routes.home, overrides: rig.overrides);
    await _advance(tester);
    expect(find.text('Add a few details'), findsNothing);
    await closeApp(tester, container);
  });
}
