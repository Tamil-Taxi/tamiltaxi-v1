import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_passenger/router/routes.dart';

import 'support/harness.dart';

void main() {
  final installed = installedAppProvider.overrideWithValue(const InstalledApp(app: PushApp.passenger, version: '0.1.6'));

  testWidgets('Account shows the installed version', (tester) async {
    await pumpRoute(tester, Routes.account, overrides: [installed]);
    expect(find.text('Tamil Taxi 0.1.6 · Made in Tamil Nadu', skipOffstage: false), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
  });

  testWidgets('About shows the installed version', (tester) async {
    await pumpRoute(tester, Routes.about, overrides: [installed]);
    expect(find.text('Version 0.1.6'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
  });

  testWidgets('without a known version (mock mode) Account leaves it out', (tester) async {
    await pumpRoute(tester, Routes.account);
    expect(find.text('Tamil Taxi · Made in Tamil Nadu', skipOffstage: false), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
  });
}
