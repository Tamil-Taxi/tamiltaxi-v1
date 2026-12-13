import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_driver/router/routes.dart';

import 'support/harness.dart';

void main() {
  const config = AppConfig(supportPhone: '', driverRelease: AppRelease(minVersion: '0.1.5', storeUrl: 'https://x.test'));

  testWidgets('an app older than its minimum version shows only "needs to be updated"', (tester) async {
    await pumpRoute(tester, Routes.home, overrides: [
      installedAppProvider.overrideWithValue(const InstalledApp(app: PushApp.driver, version: '0.1.4')),
      appConfigProvider.overrideWith((ref) => config),
    ]);
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Tamil Taxi Driver needs to be updated'), findsOneWidget);
    expect(find.text('Update now'), findsOneWidget);
    expect(find.text('Your version: 0.1.4'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
  });

  testWidgets("the rider app's minimum doesn't block the driver app", (tester) async {
    await pumpRoute(tester, Routes.home, overrides: [
      installedAppProvider.overrideWithValue(const InstalledApp(app: PushApp.driver, version: '0.1.4')),
      appConfigProvider.overrideWith((ref) => const AppConfig(supportPhone: '', passengerRelease: AppRelease(minVersion: '9.0.0'))),
    ]);
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Tamil Taxi Driver needs to be updated'), findsNothing);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
  });
}
