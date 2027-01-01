import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

void main() {
  final pixel = MemoryImage(base64Decode(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='));

  Widget popup({required VoidCallback onButton, required VoidCallback onClose}) => MaterialApp(
        theme: TtTheme.light(),
        home: Scaffold(
          body: TtPromoPopup(
            image: pixel,
            title: 'Join the drivers group',
            buttonLabel: 'Join now',
            onButton: onButton,
            onClose: onClose,
          ),
        ),
      );

  testWidgets('the picture is read out, the button and × each do their own thing', (tester) async {
    var buttons = 0, closes = 0;
    await tester.pumpWidget(popup(onButton: () => buttons++, onClose: () => closes++));
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel('Join the drivers group'), findsOneWidget);

    await tester.tap(find.text('Join now'));
    expect((buttons, closes), (1, 0));

    await tester.tap(find.byTooltip('Close'));
    expect((buttons, closes), (1, 1));
  });

  testWidgets('fits a small phone without overflowing', (tester) async {
    tester.view.physicalSize = const Size(320, 480);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(popup(onButton: () {}, onClose: () {}));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('Join now'), findsOneWidget);
  });
}
