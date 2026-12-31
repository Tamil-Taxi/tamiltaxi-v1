// Dev tool: renders every Design gallery frame, plus the screens added after the design, to PNGs. This is how
// docs/design/ is refreshed from the app (see docs/design/index.md).
//
//   flutter test test/tool/design_export_test.dart --dart-define=OUT_DIR=/tmp/shots
//
// In Tamil: --dart-define=TAMIL_FONT=/usr/share/fonts/truetype/noto/NotoSansTamil-Regular.ttf (tests have no system
// fonts); the texts still in English go to <OUT_DIR>/<frame id>.txt.
//
// Writes <OUT_DIR>/<frame id>.png (780 × 1688). Skipped when OUT_DIR is not given, so it never runs in normal
// test runs.
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide Text;
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_driver/features/design_gallery/gallery_registry.dart';
import 'package:tamiltaxi_driver/router/routes.dart';
import 'package:tamiltaxi_driver/state/app_language.dart';
import 'package:tamiltaxi_ui/tr.dart';

import '../support/harness.dart';

const _outDir = String.fromEnvironment('OUT_DIR');

/// Only these frame IDs (comma-separated), e.g. `--dart-define=ONLY=D-15,D-27`.
const _only = String.fromEnvironment('ONLY');
const _tamilFont = String.fromEnvironment('TAMIL_FONT');
const _width = int.fromEnvironment('WIDTH', defaultValue: 390);

Future<void> _useTamil() async {
  SharedPreferences.setMockInitialValues({'tamiltaxi.driver.language': AppLanguage.tamil.name});
  await AppLanguage.load();
  final bytes = File(_tamilFont).readAsBytesSync();
  await (FontLoader('Tamil')..addFont(Future.value(ByteData.sublistView(bytes)))).load();
  Text.fallbackFonts = const ['Tamil'];
}

/// What is on screen in English letters.
void _listEnglish(WidgetTester tester, String path) {
  final texts = {
    for (final e in find.byType(RichText, skipOffstage: false).evaluate()) (e.widget as RichText).text.toPlainText(),
  }.where(RegExp('[A-Za-z]{3}').hasMatch);
  File(path).writeAsStringSync(texts.join('\n'));
}

/// Screens added after the original design, opened through their real route. One with a gallery frame's ID
/// replaces that frame (the screen as it is in the flow today).
const extraShots = <({String id, String name, String route, String? tap})>[
  (id: 'D-27', name: 'Profile photo', route: Routes.profilePhoto, tap: null),
  (id: 'D-28', name: 'My documents', route: Routes.accountDocuments, tap: null),
  (id: 'D-29', name: 'Vehicle details', route: Routes.vehicleDetails, tap: null),
  (id: 'D-30', name: 'UPI ID', route: Routes.upiId, tap: null),
  (id: 'D-31', name: 'Emergency contact', route: Routes.emergencyContact, tap: null),
  (id: 'D-32', name: 'Booking preferences', route: Routes.bookingPreferences, tap: null),
  (id: 'D-34', name: 'Help & support', route: Routes.help, tap: null),
  (id: 'D-35', name: 'Raise a ticket', route: '/help/new-ticket', tap: null),
  (id: 'D-36', name: 'Chat with passenger', route: Routes.chat, tap: null),
  (id: 'D-38', name: 'Terms', route: '/legal/terms', tap: null),
  (id: 'D-39', name: 'Privacy', route: '/legal/privacy', tap: null),
];

void main() {
  if (_tamilFont.isNotEmpty) setUpAll(_useTamil);

  bool wanted(String id) => _only.isEmpty || _only.split(',').contains(id);

  Future<void> shoot(WidgetTester tester, String id, String route, {String? tap}) async {
    await pumpRoute(tester, route, width: _width.toDouble());
    await tester.pump(const Duration(milliseconds: 1500));
    if (tap != null) {
      await tester.tap(find.text(tap).first);
      await tester.pump(const Duration(milliseconds: 400));
      await tester.pump(const Duration(milliseconds: 400));
    }
    await precacheImages(tester);
    await saveScreenshot(tester, '$_outDir/$id.png');
    if (_tamilFont.isNotEmpty) _listEnglish(tester, '$_outDir/$id.txt');
    // Unmount and let any timers the screen started run out.
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
  }

  final replaced = {for (final s in extraShots) s.id};
  for (final e in galleryEntries.where((e) => wanted(e.id) && !replaced.contains(e.id))) {
    testWidgets(
      'export ${e.id} ${e.name}',
      (tester) => shoot(tester, e.id, Routes.galleryView(e.id)),
      skip: _outDir.isEmpty,
    );
  }
  for (final s in extraShots.where((s) => wanted(s.id))) {
    testWidgets(
      'export ${s.id} ${s.name}',
      (tester) => shoot(tester, s.id, s.route, tap: s.tap),
      skip: _outDir.isEmpty,
    );
  }
}
