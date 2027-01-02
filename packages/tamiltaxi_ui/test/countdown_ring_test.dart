import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

void main() {
  for (final off in [false, true]) {
    testWidgets('runs its full time with the phone\'s animations ${off ? 'off' : 'on'}', (tester) async {
      tester.platformDispatcher.accessibilityFeaturesTestValue = FakeAccessibilityFeatures(disableAnimations: off);
      addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
      var finished = false;
      await tester.pumpWidget(MaterialApp(
        theme: TtTheme.light(),
        home: CountdownRing(duration: const Duration(seconds: 30), onFinished: () => finished = true, child: const SizedBox()),
      ));
      await tester.pump(const Duration(seconds: 29));
      expect(finished, isFalse);
      await tester.pump(const Duration(seconds: 2));
      expect(finished, isTrue);
    });
  }
}
