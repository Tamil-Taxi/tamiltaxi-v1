import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

import 'models.dart';

/// The car owner's side of the API (`/operator`). Trips come without the customers.
class OperatorApi {
  const OperatorApi(this._api);
  final ApiClient _api;

  static const _app = 'operator';

  /// Sends the login code (WhatsApp, else SMS).
  Future<void> requestCode(String phone) => _api.post('/auth/otp', {'phone': apiPhone(phone), 'app': _app});

  Future<void> verifyCode(String phone, String code) async {
    final res = await _api.post('/auth/verify', {'phone': apiPhone(phone), 'code': code, 'app': _app}) as Map;
    await _api.session.save(token: res['accessToken'] as String);
  }

  Future<void> signOut() => _api.session.clear();

  /// Null until the owner gave a name.
  Future<Operator?> me() async {
    final o = (await _api.get('/operator') as Map)['operator'] as Map?;
    return o == null ? null : (name: o['name'] as String, phone: o['phone'] as String);
  }

  Future<void> saveName(String name) => _api.put('/operator', {'name': name});

  Future<List<DriverLink>> drivers(Period period) async => [
    for (final l in (await _api.get('/operator/drivers', query: {'period': period.name}) as Map)['items'] as List)
      DriverLink.fromJson((l as Map).cast()),
  ];

  Future<DriverAccounts> accounts(String driverId, Period period) async => DriverAccounts.fromJson(
    (await _api.get('/operator/drivers/$driverId/earnings', query: {'period': period.name}) as Map).cast(),
  );

  Future<void> invite(String phone) => _api.post('/operator/invites', {'phone': apiPhone(phone)});

  /// Withdraws an invite, or takes a driver off the owner's list.
  Future<void> remove(String linkId) => _api.delete('/operator/links/$linkId');
}

final operatorApiProvider = Provider<OperatorApi>((ref) => OperatorApi(ref.watch(apiClientProvider)));

/// Goes up after every change made here, every [Shell] tick and on return to the app: what is on screen loads again.
class RefreshTick extends Notifier<int> {
  @override
  int build() => 0;
  void bump() => state++;
}

final refreshProvider = NotifierProvider<RefreshTick, int>(RefreshTick.new);

/// The signed-in owner. Reset on sign-out.
final operatorProvider = FutureProvider.autoDispose<Operator?>((ref) => ref.watch(operatorApiProvider).me());

/// Every invite and driver, with the fares of the period.
final linksProvider = FutureProvider.autoDispose.family<List<DriverLink>, Period>((ref, period) {
  ref.watch(refreshProvider);
  return ref.watch(operatorApiProvider).drivers(period);
});

final accountsProvider = FutureProvider.autoDispose.family<DriverAccounts, ({String driverId, Period period})>((
  ref,
  key,
) {
  ref.watch(refreshProvider);
  return ref.watch(operatorApiProvider).accounts(key.driverId, key.period);
});
