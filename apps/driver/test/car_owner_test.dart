// Account › Car owner: an invite shows on Home and in Account, says what the owner will see, and can be accepted,
// declined and left. Without an owner or invite, Account has no such row.
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:tamiltaxi_driver/router/routes.dart';

import 'support/harness.dart';
import 'support/live_fakes.dart';

const _driver = {
  'id': 'd1',
  'status': 'APPROVED',
  'vehicleKind': 'CAB',
  'vehicleModel': 'WagonR',
  'plate': 'TN 37 AB 4521',
  'upiId': 'anbu@okaxis',
  // Nothing left to add: Home doesn't open its one-time sheet over the banner.
  'vehicle': {'make': 'Maruti Suzuki', 'model': 'WagonR', 'year': 2021, 'fuel': 'CNG', 'color': 'White', 'plate': 'TN 37 AB 4521', 'kind': 'CAB'},
  'user': {'name': 'Anbu R', 'phone': '+919843012345', 'dateOfBirth': '1990-05-01'},
};
const _owner = {'linkId': 'l1', 'name': 'Selvam Cars', 'phone': '+919876543210'};

http.Response _json(Object body, [int status = 200]) =>
    http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});

class _Api {
  bool isInvited = true;
  bool isAccepted = false;
  final calls = <String>[];

  MockClient get client => MockClient((req) async {
        final path = req.url.path;
        if (path == '/v1/drivers/me/operator') {
          return _json({
            'current': isAccepted ? {..._owner, 'acceptedAt': '2026-12-26T05:00:00Z'} : null,
            'invites': isInvited ? [_owner] : <Object>[],
          });
        }
        if (path.startsWith('/v1/drivers/me/operator/l1')) {
          calls.add('${req.method} $path');
          isAccepted = req.method == 'POST';
          isInvited = false;
          return http.Response('', 204);
        }
        if (path == '/v1/drivers/me') return _json(_driver);
        if (path == '/v1/me') return _json({'emergencyContacts': <Object>[]});
        if (path == '/v1/drivers/me/documents') return _json(<Object>[]);
        return _json({'message': 'Not here'}, 404);
      });
}

Future<void> _advance(WidgetTester tester, [int tenths = 15]) async {
  for (var i = 0; i < tenths; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

late ProviderContainer _container;

Future<_Api> _open(WidgetTester tester, String route, {bool isInvited = true}) async {
  final api = _Api()..isInvited = isInvited;
  final rig = await LiveRig.create(prefs: const {'tamiltaxi.accessToken': 'token', 'tamiltaxi.driverId': 'd1'}, client: api.client);
  _container = await pumpRoute(tester, route, overrides: rig.overrides);
  await _advance(tester);
  return api;
}

/// Dev: `--dart-define=SHOTS=<dir>` saves the invite page.
const _shots = String.fromEnvironment('SHOTS');

void main() {
  testWidgets('an invite is on Home; accepting shows the owner, leaving asks first', (tester) async {
    final api = await _open(tester, Routes.home);
    expect(find.text('Selvam Cars invited you'), findsOneWidget);
    await tester.tap(find.text('View'));
    await _advance(tester);

    if (_shots.isNotEmpty) await saveScreenshot(tester, '$_shots/invite.png');
    expect(find.text('wants to add you as their driver'), findsOneWidget);
    expect(find.text('+91 98765 43210'), findsOneWidget);
    expect(find.text("Your live location while you're online"), findsOneWidget);
    await tester.tap(find.text('Accept'));
    await _advance(tester);
    expect(api.calls, ['POST /v1/drivers/me/operator/l1/accept']);
    expect(find.text('You drive for them'), findsOneWidget);

    await tester.tap(find.text('Leave'));
    await _advance(tester);
    expect(find.text('Leave Selvam Cars?'), findsOneWidget);
    await tester.tap(find.text('Leave').last);
    await _advance(tester);
    expect(api.calls.last, 'DELETE /v1/drivers/me/operator/l1');
    expect(find.text('No car owner'), findsOneWidget);
    await closeApp(tester, _container);
  });

  testWidgets('declining an invite from Account', (tester) async {
    final api = await _open(tester, Routes.account);
    await tester.tap(find.text('Car owner'));
    await _advance(tester);
    await tester.tap(find.text('Decline'));
    await _advance(tester);
    expect(api.calls, ['DELETE /v1/drivers/me/operator/l1']);
    await closeApp(tester, _container);
  });

  testWidgets('no owner, no row in Account', (tester) async {
    await _open(tester, Routes.account, isInvited: false);
    expect(find.text('UPI ID'), findsOneWidget);
    expect(find.text('Car owner'), findsNothing);
    await closeApp(tester, _container);
  });
}
