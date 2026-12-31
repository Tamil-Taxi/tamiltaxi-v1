// Account › Refer a driver opens the phone's share sheet with the app's Google Play link, in the app's language.
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' show Scrollable;
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_driver/common/launch.dart';
import 'package:tamiltaxi_driver/router/routes.dart';
import 'package:tamiltaxi_driver/state/app_language.dart';

import 'support/harness.dart';

void main() {
  const channel = MethodChannel('dev.fluttercommunity.plus/share');

  Future<void> load(Map<String, Object> prefs) async {
    SharedPreferences.setMockInitialValues(prefs);
    await AppLanguage.load();
  }

  tearDown(() => load({}));

  Future<String> sharedText(WidgetTester tester, String row) async {
    final shared = <String>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, (call) async {
      shared.add((call.arguments as Map)['text'] as String);
      return 'dev.fluttercommunity.plus/share/unavailable';
    });
    addTearDown(() => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, null));
    final container = await pumpRoute(tester, Routes.account);
    await tester.scrollUntilVisible(find.text(row), 200, scrollable: find.byType(Scrollable).last);
    await tester.pumpAndSettle();
    await tester.tap(find.text(row));
    await tester.pumpAndSettle();
    await closeApp(tester, container);
    return shared.single;
  }

  testWidgets('shares the Google Play link', (tester) async {
    await load({});
    final text = await sharedText(tester, 'Refer a driver');
    expect(text, startsWith('Drive with Tamil Taxi'));
    expect(text, endsWith('\n$kDriverAppLink'));
  });

  testWidgets('the message is in Tamil when the app is', (tester) async {
    await load({'tamiltaxi.driver.language': 'tamil'});
    final text = await sharedText(tester, 'டிரைவர்களுக்குச் சொல்லுங்கள்');
    expect(text, isNot(contains('commission')));
    expect(text, endsWith('\n$kDriverAppLink'));
  });
}
