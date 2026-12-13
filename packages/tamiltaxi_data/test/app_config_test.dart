import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

void main() {
  test('parses GET /app-config: the support number, trimmed', () {
    final c = AppConfig.fromJson({'supportPhone': ' +91 422 111 2222 '});
    expect(c.supportPhone, '+91 422 111 2222');
  });

  test('the dispatch lead and the support number come from the server; none is made up', () {
    final c = AppConfig.fromJson({'scheduledDispatchLeadMin': 45, 'supportPhone': '+91 98430 12345'});
    expect(c.scheduledDispatchLeadMin, 45);
    expect(c.hasSupportPhone, isTrue);
    final old = AppConfig.fromJson(const {});
    expect(old.scheduledDispatchLeadMin, 30, reason: 'older servers: the default lead');
    expect(old.supportPhone, isEmpty);
    expect(old.hasSupportPhone, isFalse);
    expect(AppConfig.fallback.hasSupportPhone, isFalse, reason: 'no fake number when the API is unreachable');
  });

  test('compares versions part by part, ignoring the build; anything unreadable is null', () {
    expect(compareVersions('0.1.10', '0.1.9'), 1);
    expect(compareVersions('0.1.3', '0.1.4'), -1);
    expect(compareVersions('0.1.4+6', '0.1.4'), 0);
    expect(compareVersions('0.2', '0.2.0'), 0);
    expect(compareVersions('1.0.0', '0.9.9'), 1);
    expect(compareVersions('0.1.4', ''), isNull);
    expect(compareVersions('v0.1', '0.1'), isNull);
  });

  test("reads each app's minimum version; older servers and odd values ask for no update", () {
    final c = AppConfig.fromJson({
      'apps': {
        'passenger': {'minVersion': ' 0.1.4 ', 'storeUrl': 'https://play.google.com/store/apps/details?id=com.tamiltaxi.passenger'},
        'driver': {'minVersion': 5},
      },
    });
    expect(c.releaseOf(PushApp.passenger).minVersion, '0.1.4');
    expect(c.releaseOf(PushApp.passenger).requiresUpdate('0.1.3'), isTrue);
    expect(c.releaseOf(PushApp.passenger).requiresUpdate('0.1.4'), isFalse);
    expect(c.releaseOf(PushApp.passenger).requiresUpdate('0.2.0'), isFalse);
    expect(c.releaseOf(PushApp.driver).requiresUpdate('0.0.1'), isFalse, reason: 'a minimum that is not text');
    expect(AppConfig.fromJson(const {}).releaseOf(PushApp.driver).requiresUpdate('0.0.1'), isFalse);
    expect(AppConfig.fallback.releaseOf(PushApp.passenger).requiresUpdate('0.0.1'), isFalse, reason: 'API unreachable');
    expect(const AppRelease(minVersion: '0.1.4').requiresUpdate('unknown'), isFalse);
  });

  test("an update is required only for this app, below its minimum, with the Play listing as the default link", () async {
    Future<AppRelease?> required(InstalledApp? installed, AppConfig config) async {
      final container = ProviderContainer(overrides: [
        installedAppProvider.overrideWithValue(installed),
        appConfigProvider.overrideWith((ref) => config),
      ]);
      await container.read(appConfigProvider.future);
      final update = container.read(requiredUpdateProvider);
      container.dispose();
      return update;
    }

    const config = AppConfig(supportPhone: '', driverRelease: AppRelease(minVersion: '0.1.5'));
    const old = InstalledApp(app: PushApp.driver, version: '0.1.4', packageName: 'com.tamiltaxi.driver');
    final update = await required(old, config);
    expect(update?.minVersion, '0.1.5');
    expect(update?.storeUrl, 'https://play.google.com/store/apps/details?id=com.tamiltaxi.driver');
    expect(await required(const InstalledApp(app: PushApp.driver, version: '0.1.5'), config), isNull);
    expect(await required(const InstalledApp(app: PushApp.passenger, version: '0.1.0'), config), isNull,
        reason: "the driver's minimum is not the rider's");
    expect(await required(null, config), isNull, reason: 'mock mode: no installed version, no check');
    const linked = AppConfig(supportPhone: '', driverRelease: AppRelease(minVersion: '0.1.5', storeUrl: 'https://x.test'));
    expect((await required(old, linked))?.storeUrl, 'https://x.test');
  });

  testWidgets('a failed app config or city list is fetched again, not kept for the session', (tester) async {
    final calls = <String, int>{};
    SharedPreferences.setMockInitialValues({});
    final session = await ApiSession.load();
    final api = ApiClient(
      baseUrl: 'http://api.test/v1',
      session: session,
      client: MockClient((req) async {
        // Each path fails twice (the request and its one retry): offline at first.
        final n = calls[req.url.path] = (calls[req.url.path] ?? 0) + 1;
        if (n <= 2) throw http.ClientException('no network');
        return req.url.path.endsWith('/cities')
            ? http.Response('[{"id":"c1","name":"Madurai","state":"Tamil Nadu","centerLat":9.93,"centerLng":78.12}]', 200)
            : http.Response('{"supportPhone":"+91 98430 12345","scheduledDispatchLeadMin":40}', 200);
      }),
    );
    final container = ProviderContainer(overrides: [isLiveApiProvider.overrideWithValue(true), apiClientProvider.overrideWithValue(api)]);
    Future<void> settle() async {
      for (var i = 0; i < 3; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
    }

    container.listen(appConfigProvider, (_, _) {});
    await settle();
    expect(container.read(appConfigProvider).value?.hasSupportPhone, isFalse, reason: 'offline: the fallback');
    await tester.pump(const Duration(seconds: 30));
    await settle();
    expect(container.read(appConfigProvider).value?.supportPhone, '+91 98430 12345');
    expect(container.read(dispatchLeadMinProvider), 40);

    container.listen(serviceCitiesProvider, (_, _) {});
    await settle();
    expect(container.read(serviceCitiesProvider).value, isEmpty);
    await tester.pump(const Duration(seconds: 30));
    await settle();
    expect(container.read(serviceCitiesProvider).value?.single.name, 'Madurai');
    container.dispose();
  });
}
