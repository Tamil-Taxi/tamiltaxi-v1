import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_driver/l10n/tamil.dart';
import 'package:tamiltaxi_driver/router/routes.dart';
import 'package:tamiltaxi_driver/state/app_language.dart';
import 'package:tamiltaxi_driver/state/request_voice.dart';
import 'package:tamiltaxi_ui/tr.dart' show Phrasebook, trNow;

import 'support/harness.dart';

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    await AppLanguage.load();
  });
  tearDown(() async {
    SharedPreferences.setMockInitialValues({});
    await AppLanguage.load();
  });

  testWidgets('choosing Tamil changes the app, the voice and the notifications at once, and is kept', (tester) async {
    final container = await pumpRoute(tester, Routes.welcome);
    expect(find.text('Continue with phone number'), findsOneWidget);
    await tester.tap(find.text('English'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('தமிழ்'));
    await tester.pumpAndSettle();
    expect(find.text('Continue with phone number'), findsNothing);
    expect(find.text('போன் நம்பரில் தொடரவும்'), findsOneWidget);
    expect(container.read(requestVoiceProvider).language, VoiceLanguage.tamil);
    expect(trNow('New ride request · ₹120'), 'புதிய ரைடு · ₹120');

    await AppLanguage.load();
    expect(AppLanguage.current, AppLanguage.tamil);
    await closeApp(tester, container);
  });

  testWidgets('English until the driver picks another, on a Tamil phone too', (tester) async {
    tester.platformDispatcher.localeTestValue = const Locale('ta', 'IN');
    addTearDown(tester.platformDispatcher.clearLocaleTestValue);
    await AppLanguage.load();
    expect(AppLanguage.current, AppLanguage.english);
  });

  test('a translation only has values its phrase has, and no two values stand side by side', () {
    for (final MapEntry(key: en, value: ta) in driverTamil.entries) {
      expect(en, isNot(contains('}{')), reason: en);
      for (final slot in RegExp(r'\{\d\}').allMatches(ta)) {
        expect(en, contains(slot[0]), reason: ta);
      }
    }
  });

  test('sentences put together at run time', () {
    final book = Phrasebook(driverTamil);
    expect(book.translate('3 of 5 documents verified'), '5-ல் 3 ஆவணங்கள் சரிபார்க்கப்பட்டன');
    expect(book.translate('New delivery request · ₹180'), 'புதிய டெலிவரி · ₹180');
    expect(book.translate("You're 1.2 km from the pickup point"), 'பிக்கப்பிலிருந்து 1.2 கி.மீ தூரத்தில் இருக்கிறீர்கள்');
  });

  test("every screen draws its texts in the app's language", () {
    // Terms and Privacy are legal texts and the gallery is a dev tool: both stay in English.
    final plain = [
      for (final f in Directory('lib').listSync(recursive: true).whereType<File>())
        if (f.path.endsWith('.dart') && !f.path.contains('design_gallery') && !f.path.endsWith('legal_screen.dart'))
          if (RegExp(r'\bText(\.rich)?\(').hasMatch(f.readAsStringSync()) &&
              !f.readAsStringSync().contains("import 'package:tamiltaxi_ui/tr.dart'"))
            f.path,
    ];
    expect(plain, isEmpty, reason: "import Flutter with `hide Text`, and package:tamiltaxi_ui/tr.dart");
  });
}
