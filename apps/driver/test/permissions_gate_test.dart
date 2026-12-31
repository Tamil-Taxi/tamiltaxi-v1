// D-03c: after the OTP (and at start-up) a driver missing any permission sees the list; each row ticks once allowed
// and Continue opens only when all are, or one stayed off after two tries.
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_driver/common/start_route.dart';
import 'package:tamiltaxi_driver/router/routes.dart';
import 'package:tamiltaxi_driver/state/app_permissions.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import 'app_permissions_test.dart' show FakeChecker;
import 'support/harness.dart';

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('Continue opens once every permission is allowed, then goes on to the next page', (tester) async {
    final checker = FakeChecker()..granted.addAll([AppPermission.location, AppPermission.notifications]);
    final container = await pumpRoute(
      tester,
      Routes.permissions(next: Routes.documents),
      overrides: [appPermissionCheckerProvider.overrideWithValue(checker)],
    );
    await tester.pump();
    expect(find.text('2 of 5 allowed'), findsOneWidget);
    expect(find.byIcon(Symbols.check_circle_rounded), findsNWidgets(2));
    expect(find.text('Allow all 5 to continue'), findsOneWidget);
    final continueButton = find.widgetWithText(TtButton, 'Continue');
    expect(tester.widget<TtButton>(continueButton).onPressed, isNull);

    await tester.tap(find.text('Display over other apps'));
    await tester.pump();
    expect(checker.requested, [AppPermission.overlay]);

    // Allowed in Settings, then back in the app.
    checker.granted.addAll(AppPermission.values);
    await container.read(missingPermissionsProvider.notifier).refresh();
    await tester.pump();
    expect(find.text('5 of 5 allowed'), findsOneWidget);
    expect(tester.widget<TtButton>(continueButton).onPressed, isNotNull);

    await tester.tap(continueButton);
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 200));
    }
    expect(find.text('5 of 5 allowed'), findsNothing);
  });

  testWidgets('sign-in and start-up go through D-03c only while something is missing', (tester) async {
    final checker = FakeChecker()..granted.add(AppPermission.location);
    late WidgetRef ref;
    await tester.pumpWidget(ProviderScope(
      overrides: [appPermissionCheckerProvider.overrideWithValue(checker)],
      child: Consumer(builder: (context, r, _) {
        ref = r;
        return const SizedBox();
      }),
    ));
    expect(await permissionsFirst(ref, Routes.home), Routes.permissions(next: Routes.home));
    checker.granted.addAll(AppPermission.values);
    expect(await permissionsFirst(ref, Routes.home), Routes.home);
  });

  testWidgets("a phone that can't turn one on: tried twice, Continue opens, also at the next start", (tester) async {
    final checker = FakeChecker()
      ..granted.addAll(AppPermission.values)
      ..granted.remove(AppPermission.battery);
    await pumpRoute(
      tester,
      Routes.permissions(next: Routes.documents),
      overrides: [appPermissionCheckerProvider.overrideWithValue(checker)],
    );
    await tester.pump();
    final continueButton = find.widgetWithText(TtButton, 'Continue');
    expect(tester.widget<TtButton>(continueButton).onPressed, isNull);
    await tester.tap(find.text('No battery limits'));
    await tester.pumpAndSettle();
    expect(tester.widget<TtButton>(continueButton).onPressed, isNull, reason: 'one refusal is not enough');
    expect(find.textContaining('Tap Allow once more'), findsOneWidget);
    await tester.tap(find.text('No battery limits'));
    await tester.pumpAndSettle();
    expect(find.text('4 of 5 allowed'), findsOneWidget);
    expect(find.text("Some phones can't turn all of these on. You can continue."), findsOneWidget);
    expect(tester.widget<TtButton>(continueButton).onPressed, isNotNull);

    final next = ProviderContainer(overrides: [appPermissionCheckerProvider.overrideWithValue(checker)]);
    addTearDown(next.dispose);
    await next.read(missingPermissionsProvider.notifier).refresh();
    expect(next.read(missingPermissionsProvider), [AppPermission.battery]);
    expect(next.read(missingPermissionsProvider.notifier).blocking, isEmpty);
  });

  testWidgets('notifications stay required after a refusal', (tester) async {
    final checker = FakeChecker()
      ..granted.addAll(AppPermission.values)
      ..granted.remove(AppPermission.notifications);
    final c = ProviderContainer(overrides: [appPermissionCheckerProvider.overrideWithValue(checker)]);
    addTearDown(c.dispose);
    await c.read(missingPermissionsProvider.notifier).fix(AppPermission.notifications);
    expect(c.read(missingPermissionsProvider.notifier).blocking, [AppPermission.notifications]);
  });

  testWidgets('an Android Go phone (no "Display over other apps"): the row is not shown', (tester) async {
    final checker = FakeChecker()
      ..granted.addAll(AppPermission.values)
      ..granted.remove(AppPermission.overlay)
      ..unavailable.add(AppPermission.overlay);
    await pumpRoute(
      tester,
      Routes.permissions(next: Routes.documents),
      overrides: [appPermissionCheckerProvider.overrideWithValue(checker)],
    );
    await tester.pumpAndSettle();
    expect(find.text('4 of 4 allowed'), findsOneWidget);
    expect(find.text('Display over other apps'), findsNothing);
    expect(tester.widget<TtButton>(find.widgetWithText(TtButton, 'Continue')).onPressed, isNotNull);
  });
}
