import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_passenger/router/routes.dart';

import 'support/harness.dart';

void main() {
  const config = AppConfig(supportPhone: '', passengerRelease: AppRelease(minVersion: '0.1.4', storeUrl: 'https://x.test'));

  testWidgets('an app older than its minimum version shows only "needs to be updated"', (tester) async {
    await pumpRoute(tester, Routes.ride, overrides: [
      installedAppProvider.overrideWithValue(const InstalledApp(app: PushApp.passenger, version: '0.1.3')),
      appConfigProvider.overrideWith((ref) => config),
    ]);
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Tamil Taxi needs to be updated'), findsOneWidget);
    expect(find.text('Update now'), findsOneWidget);
    expect(find.text('Your version: 0.1.3'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
  });

  testWidgets('the minimum version itself (or newer) opens the app as usual', (tester) async {
    await pumpRoute(tester, Routes.ride, overrides: [
      installedAppProvider.overrideWithValue(const InstalledApp(app: PushApp.passenger, version: '0.1.4')),
      appConfigProvider.overrideWith((ref) => config),
    ]);
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Tamil Taxi needs to be updated'), findsNothing);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
  });
}
