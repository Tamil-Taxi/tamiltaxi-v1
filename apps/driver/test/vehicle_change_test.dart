// The vehicle form (live, D-25b): a new number plate asks first, then the driver is back under review on Home; a plate
// someone else has is refused clearly; what driver app 0.1.6 asks (year, fuel) is asked before saving and then sent.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:tamiltaxi_driver/features/account/vehicle_edit_screen.dart';
import 'package:tamiltaxi_driver/features/home/d13_home_screen.dart';
import 'package:tamiltaxi_driver/features/onboarding/widgets/vehicle_form.dart';
import 'package:tamiltaxi_driver/router/routes.dart';

import 'support/harness.dart';
import 'support/live_fakes.dart';

const _signedIn = {'tamiltaxi.accessToken': 'token', 'tamiltaxi.driverId': 'd1'};

/// [complete]: with everything driver app 0.1.6 asks; else as signed up before it (no make, year, fuel or birthday).
Map<String, Object?> _driver(String plate, String status, {bool complete = true}) => {
      'id': 'd1',
      'status': status,
      'vehicleKind': 'BIKE',
      'vehicleModel': complete ? 'Hero Splendor Plus' : 'Splendor',
      'vehicleColor': 'Black',
      'plate': plate,
      'upiId': 'anbu@okaxis',
      'user': {'name': 'Anbu R', 'phone': '+919843012345', if (complete) 'dateOfBirth': '1990-05-20T00:00:00.000Z'},
      if (complete) 'vehicle': {'make': 'Hero', 'model': 'Splendor Plus', 'year': 2020, 'fuel': 'PETROL', 'plate': plate},
    };

http.Response _json(Object body, [int status = 200]) =>
    http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});

class _Api {
  _Api({this.complete = true});

  bool complete;
  String plate = 'TN 37 AB 4521';
  String status = 'APPROVED';
  final patches = <Map<String, dynamic>>[];

  MockClient get client => MockClient((req) async {
        final path = req.url.path;
        if (path == '/v1/drivers/me' && req.method == 'PATCH') {
          final body = jsonDecode(req.body) as Map<String, dynamic>;
          patches.add(body);
          if (body['plate'] == 'TN 38 ZZ 9999') return _json({'message': 'Conflict'}, 409);
          if (body['plate'] != plate) status = 'PENDING';
          plate = body['plate'] as String;
          if (body['vehicleYear'] != null) complete = true;
          return _json(_driver(plate, status, complete: complete));
        }
        if (path == '/v1/drivers/me') return _json(_driver(plate, status, complete: complete));
        if (path == '/v1/drivers/me/documents') {
          return _json([
            {'type': 'VEHICLE_RC', 'status': 'NOT_UPLOADED', 'rejectReason': 'Upload the RC of your new vehicle ($plate)'},
          ]);
        }
        if (path == '/v1/me') return _json({'emergencyContacts': []});
        if (path == '/v1/kyc/me') return _json({'isEnabled': false, 'status': 'NOT_STARTED'});
        return _json({'message': 'Not here'}, 404);
      });
}

Future<void> _advance(WidgetTester tester, [Duration total = const Duration(seconds: 1)]) async {
  for (var t = Duration.zero; t < total; t += const Duration(milliseconds: 100)) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

Future<void> _typePlate(WidgetTester tester, String text) async {
  await tester.enterText(find.byKey(const ValueKey('plate-field')), text);
  await tester.pump();
}

/// The text field inside the picker labelled [label] (Make, Model, Year).
Finder _picker(String label) => find.descendant(
    of: find.ancestor(of: find.text(label), matching: find.byType(PickerField)), matching: find.byType(TextField));

void main() {
  testWidgets('a new plate asks first, then Home (back under review)', (tester) async {
    final api = _Api();
    final rig = await LiveRig.create(prefs: _signedIn, client: api.client);
    final container = await pumpRoute(tester, Routes.vehicleEdit, overrides: rig.overrides);
    await _advance(tester);
    expect(find.byType(VehicleEditScreen), findsOneWidget);

    await _typePlate(tester, 'tn38cd1234');
    expect(find.text('TN 38 CD 1234'), findsOneWidget, reason: 'spaced as it is typed');
    await tester.tap(find.text('Save'));
    await _advance(tester);
    expect(find.text('Change the number plate?'), findsOneWidget);
    expect(find.textContaining("You can't go online until an admin verifies it"), findsOneWidget);
    await tester.tap(find.text('Change plate'));
    await _advance(tester, const Duration(seconds: 2));

    expect(api.patches.single['plate'], 'TN 38 CD 1234');
    expect(find.byType(D13HomeScreen), findsOneWidget, reason: "Home, where the verify banner leads to the RC");
    await closeApp(tester, container);
  });

  testWidgets("a plate that's taken says so", (tester) async {
    final api = _Api();
    final rig = await LiveRig.create(prefs: _signedIn, client: api.client);
    final container = await pumpRoute(tester, Routes.vehicleEdit, overrides: rig.overrides);
    await _advance(tester);

    await _typePlate(tester, 'TN 38 ZZ 9999');
    await tester.tap(find.text('Save'));
    await _advance(tester);
    await tester.tap(find.text('Change plate'));
    await _advance(tester);
    expect(find.text('This number plate is already registered'), findsOneWidget);
    expect(find.byType(VehicleEditScreen), findsOneWidget);
    await closeApp(tester, container);
  });

  testWidgets('signed up before 0.1.6: year and fuel are asked before saving, then sent with the make from the model',
      (tester) async {
    final api = _Api(complete: false);
    final rig = await LiveRig.create(prefs: _signedIn, client: api.client);
    final container = await pumpRoute(tester, Routes.vehicleEdit, overrides: rig.overrides);
    await _advance(tester);

    await tester.tap(find.text('Save'));
    await _advance(tester);
    expect(find.text('Choose the make'), findsWidgets, reason: '"Splendor" has no make in front of it');
    expect(find.text('Choose the year'), findsOneWidget);
    expect(find.text('Choose the fuel on your RC'), findsOneWidget);
    expect(api.patches, isEmpty);

    await tester.tap(_picker('Make'));
    await _advance(tester);
    await tester.tap(find.text('Hero'));
    await _advance(tester);
    await tester.tap(_picker('Model'));
    await _advance(tester);
    await tester.tap(find.text('Splendor Plus'));
    await _advance(tester);
    await tester.tap(_picker('Year'));
    await _advance(tester);
    await tester.tap(find.text('2020'));
    await _advance(tester);
    await tester.tap(find.text('Petrol'));
    await tester.pump();
    await tester.tap(find.text('Save'));
    await _advance(tester);

    expect(api.patches.single, containsPair('vehicleMake', 'Hero'));
    expect(api.patches.single, containsPair('vehicleModel', 'Splendor Plus'));
    expect(api.patches.single, containsPair('vehicleYear', 2020));
    expect(api.patches.single, containsPair('vehicleFuel', 'PETROL'));
    expect(api.patches.single['plate'], 'TN 37 AB 4521', reason: 'same plate: no new RC check');
    await closeApp(tester, container);
  });

  test('the plate formatter keeps the cursor after the same letter', () {
    final f = PlateInputFormatter();
    const typed = TextEditingValue(text: 'tn38ds4313', selection: TextSelection.collapsed(offset: 10));
    expect(f.formatEditUpdate(TextEditingValue.empty, typed).text, 'TN 38 DS 4313');
    expect(f.formatEditUpdate(TextEditingValue.empty, typed).selection.baseOffset, 13);
    // A letter typed in the middle ("TN 38 S 4313" + D after the S) keeps the cursor after it.
    const middle = TextEditingValue(text: 'TN 38 SD 4313', selection: TextSelection.collapsed(offset: 8));
    final out = f.formatEditUpdate(TextEditingValue.empty, middle);
    expect(out.text, 'TN 38 SD 4313');
    expect(out.selection.baseOffset, 8);
  });
}
