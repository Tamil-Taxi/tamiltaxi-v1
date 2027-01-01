import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

void main() {
  const base = 'https://api.example/v1';

  test('reads the splash and the banners, with picture URLs under the API', () {
    final promos = Promos.fromJson({
      'splash': {
        'id': 's1',
        'title': 'Happy Diwali',
        'imagePath': '/promos/s1/image',
        'linkUrl': null,
        'startsAt': '2026-11-08T18:30:00.000Z',
        'endsAt': '2026-11-09T18:30:00.000Z',
      },
      'banners': [
        {'id': 'b1', 'title': 'Drive with us', 'imagePath': '/promos/b1/image', 'linkUrl': 'https://x.example/drive', 'startsAt': '2026-10-01T00:00:00.000Z', 'endsAt': null},
        {'id': 'b2', 'title': 'No link', 'imagePath': '/promos/b2/image', 'linkUrl': 'javascript:alert(1)', 'startsAt': '2026-10-01T00:00:00.000Z'},
        {'id': 'broken'},
      ],
    }, baseUrl: base);
    expect(promos.splash!.imageUrl, '$base/promos/s1/image');
    expect(promos.splash!.isLiveAt(DateTime.utc(2026, 11, 9)), isTrue);
    expect(promos.splash!.isLiveAt(DateTime.utc(2026, 11, 8)), isFalse);
    expect(promos.splash!.isLiveAt(DateTime.utc(2026, 11, 10)), isFalse);
    expect(promos.banners.map((b) => b.id), ['b1', 'b2']);
    expect(promos.banners[0].linkUrl, 'https://x.example/drive');
    // Only https links are opened.
    expect(promos.banners[1].linkUrl, isNull);
  });

  test('anything unexpected means no pictures', () {
    expect(Promos.fromJson(null).banners, isEmpty);
    expect(Promos.fromJson({'splash': 'x', 'banners': 'y'}).splash, isNull);
  });

  Map<String, Object?> popup(String id, {Object? link = 'https://chat.whatsapp.com/x', Object? button = 'Join now'}) => {
        'id': id,
        'title': 'Join the drivers group',
        'imagePath': '/promos/$id/image',
        'linkUrl': link,
        'buttonLabel': button,
        'startsAt': '2027-01-01T00:00:00.000Z',
      };

  test('popups keep their order and need a picture, a button and an https link', () {
    final popups = popupsFromJson([
      popup('p1', button: '  Join now  '),
      popup('no-button', button: '   '),
      popup('no-link', link: null),
      popup('bad-link', link: 'http://x.example'),
      popup('p2'),
      {'id': 'broken'},
    ], baseUrl: base);
    expect(popups.map((p) => p.id), ['p1', 'p2']);
    expect(popups[0].buttonLabel, 'Join now');
    expect(popups[0].imageUrl, '$base/promos/p1/image');
    expect(popupsFromJson({'popups': []}), isEmpty);
  });

  group('PopupMemory', () {
    setUp(() {
      SharedPreferences.setMockInitialValues({});
      PopupMemory.closedThisRun.clear();
      PopupMemory.shownThisRun = false;
    });

    test('a tapped popup never comes back; a closed one waits for the next start', () async {
      final popups = popupsFromJson([popup('p1'), popup('p2'), popup('p3')], baseUrl: base);
      expect((await PopupMemory.next(popups))?.id, 'p1');

      await PopupMemory.markTapped('p1');
      PopupMemory.closedThisRun.add('p2');
      expect((await PopupMemory.next(popups))?.id, 'p3');

      // One a start.
      PopupMemory.shownThisRun = true;
      expect(await PopupMemory.next(popups), isNull);

      // The next start: the closed one is back, the tapped one isn't.
      PopupMemory.shownThisRun = false;
      PopupMemory.closedThisRun.clear();
      expect((await PopupMemory.next(popups))?.id, 'p2');
    });

    test('keeps the newest 50 taps', () async {
      for (var i = 0; i < 55; i++) {
        await PopupMemory.markTapped('p$i');
      }
      await PopupMemory.markTapped('p3');
      final tapped = await PopupMemory.tapped();
      expect(tapped.length, 50);
      expect(tapped, containsAll(['p3', 'p54', 'p6']));
      expect(tapped.contains('p5'), isFalse);
    });
  });
}
