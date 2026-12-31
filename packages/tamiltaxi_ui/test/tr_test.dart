import 'package:flutter/material.dart' hide Text;
import 'package:flutter_test/flutter_test.dart';
import 'package:tamiltaxi_ui/tr.dart';

void main() {
  final book = Phrasebook({
    'Earnings': 'வருமானம்',
    'Bike': 'பைக்',
    '{0} km': '{0} கி.மீ',
    '{0} of {1} verified': '{1}-ல் {0} சரி',
    '{0} verified': '{0} சரி',
  });

  test('exact, capitals, spaces around, unknown text', () {
    expect(book.translate('Earnings'), 'வருமானம்');
    expect(book.translate('EARNINGS'), 'வருமானம்');
    expect(book.translate('Bike '), 'பைக் ');
    expect(book.translate('Karthik'), 'Karthik');
    expect(book.translate('₹120'), '₹120');
  });

  test('values in a sentence are kept, the most specific sentence wins', () {
    expect(book.translate('3 of 5 verified'), '5-ல் 3 சரி');
    expect(book.translate('Bike verified'), 'பைக் சரி');
  });

  test('parts joined with a dot are translated one by one', () {
    expect(book.translate('Bike · 4.2 km · Karthik'), 'பைக் · 4.2 கி.மீ · Karthik');
  });

  testWidgets('Text follows the scope; English without one; RawText never changes', (tester) async {
    Widget app(Phrasebook? b) => TrScope(
        book: b, child: const MaterialApp(home: Column(children: [Text('Earnings'), RawText('Bike')])));
    await tester.pumpWidget(app(null));
    expect(find.text('Earnings'), findsOneWidget);
    await tester.pumpWidget(app(book));
    expect(find.text('வருமானம்'), findsOneWidget);
    expect(find.text('Bike'), findsOneWidget);
  });
}
