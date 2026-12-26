import 'package:flutter/painting.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart' hide SosAlert;

import 'models.dart';

/// The admin API (the same endpoints and permissions as the admin panel).
class StaffApi {
  const StaffApi(this._api);
  final ApiClient _api;

  static const pageSize = 20;

  Future<void> signIn(String email, String password) async {
    final res = await _api.post('/auth/admin/login', {'email': email, 'password': password}) as Map;
    await _api.session.save(token: res['accessToken'] as String);
  }

  Future<void> signOut() async {
    // Private documents must not stay in memory for the next person.
    imageCache
      ..clear()
      ..clearLiveImages();
    await _api.session.clear();
  }

  Future<Staff> me() async => Staff.fromJson(await _api.get('/admin/me'));
  Future<Stats> stats() async => Stats.fromJson(await _api.get('/admin/stats'));

  Future<Map<ReviewStage, int>> reviewCounts() async {
    final counts = (await _api.get('/admin/approvals', query: {'pageSize': 1}) as Map)['counts'] as Map? ?? const {};
    return {for (final s in ReviewStage.values) s: (counts[s.name] as num?)?.round() ?? 0};
  }

  Future<Page<DriverInfo>> reviews(ReviewStage stage, int page) async => Page.of(
    await _api.get('/admin/approvals', query: {'stage': stage.name, 'page': page, 'pageSize': pageSize}),
    DriverInfo.fromJson,
  );

  Future<Page<DriverInfo>> drivers(int page, {String? q, String? status, bool? online}) async => Page.of(
    await _api.get(
      '/admin/drivers',
      query: {'page': page, 'pageSize': pageSize, 'q': q, 'status': status, 'online': online},
    ),
    DriverInfo.fromJson,
  );

  Future<DriverInfo> driver(String id) async =>
      DriverInfo.fromJson((await _api.get('/admin/drivers/$id') as Map).cast());

  /// Verify (with the date it is valid until, if printed) or reject with the [reason] the driver sees.
  Future<void> review(String driverId, UploadKind kind, {required bool isOk, String? reason, DateTime? validUntil}) {
    if (kind == UploadKind.photo) {
      return _api.post('/admin/drivers/$driverId/photo', {'isApproved': isOk, 'reason': ?reason});
    }
    return _api.post('/admin/drivers/$driverId/documents/${kind.api}', {
      'status': isOk ? 'VERIFIED' : 'REJECTED',
      'reason': ?reason,
      if (validUntil != null) 'expiresOn': dayToApi(validUntil),
    });
  }

  Future<void> setDriverStatus(String id, String status, {String? reason}) =>
      _api.patch('/admin/drivers/$id', {'status': status, 'reason': ?reason});

  Future<void> takeOffline(String id) => _api.post('/admin/drivers/$id/offline');

  Future<Page<TripInfo>> trips(int page, {String? q, String? status}) async => Page.of(
    await _api.get('/admin/trips', query: {'page': page, 'pageSize': pageSize, 'q': q, 'status': status}),
    TripInfo.fromJson,
  );

  Future<TripInfo> trip(String id) async => TripInfo.fromJson((await _api.get('/admin/trips/$id') as Map).cast());

  Future<Page<Ticket>> tickets(int page, {String? status}) async => Page.of(
    await _api.get('/admin/tickets', query: {'page': page, 'pageSize': pageSize, 'status': status}),
    Ticket.fromJson,
  );

  Future<void> updateTicket(String id, String status, {String? message}) =>
      _api.patch('/admin/tickets/$id', {'status': status, 'message': ?message});

  Future<Page<SosAlert>> sos(int page, {String? status}) async => Page.of(
    await _api.get('/admin/sos', query: {'page': page, 'pageSize': pageSize, 'status': status}),
    SosAlert.fromJson,
  );

  Future<int> openSos() async =>
      ((await _api.get('/admin/sos', query: {'pageSize': 1}) as Map)['open'] as num?)?.round() ?? 0;

  Future<void> acknowledgeSos(String id) => _api.post('/admin/sos/$id/ack');

  Future<void> closeSos(String id, {required bool isFalseAlarm, String? note}) =>
      _api.post('/admin/sos/$id/resolve', {'status': isFalseAlarm ? 'FALSE_ALARM' : 'RESOLVED', 'note': ?note});

  /// Scheduled ones first, then the latest sent ones.
  Future<List<Campaign>> campaigns() async => [
    for (final c in await _api.get('/admin/campaigns') as List) Campaign.fromJson((c as Map).cast()),
  ];

  /// A notification to every rider or every driver, now or at [sendAt].
  Future<void> sendCampaign({
    required String title,
    required String body,
    required bool toDrivers,
    required CampaignTarget target,
    DateTime? sendAt,
  }) => _api.post('/admin/campaigns', {
    'title': title,
    'body': body,
    'app': toDrivers ? 'DRIVER' : 'PASSENGER',
    'target': toDrivers ? CampaignTarget.home.api : target.api,
    if (sendAt != null) 'sendAt': sendAt.toUtc().toIso8601String(),
  });

  Future<void> cancelCampaign(String id) => _api.post('/admin/campaigns/$id/cancel');

  /// A private file (document, photo, ticket attachment), loaded with the staff token.
  ImageProvider file(String name) {
    if (name.startsWith('http')) return NetworkImage(name);
    return NetworkImage(
      '${_api.baseUrl}/admin/files/${Uri.encodeComponent(name)}',
      headers: {'authorization': 'Bearer ${_api.session.token}'},
    );
  }
}

final staffApiProvider = Provider<StaffApi>((ref) => StaffApi(ref.watch(apiClientProvider)));

/// Goes up after every change made here and every push received: lists and counts on screen load again.
class RefreshTick extends Notifier<int> {
  @override
  int build() => 0;
  void bump() => state++;
}

final refreshProvider = NotifierProvider<RefreshTick, int>(RefreshTick.new);

/// The signed-in staff member. Reset on sign-out (the shell is rebuilt).
final staffProvider = FutureProvider.autoDispose<Staff>((ref) => ref.watch(staffApiProvider).me());

/// Everything on Home. Parts the role can't see are null.
class HomeData {
  const HomeData({required this.stats, this.reviews, this.openSos});
  final Stats stats;
  final Map<ReviewStage, int>? reviews;
  final int? openSos;
}

final homeProvider = FutureProvider.autoDispose<HomeData>((ref) async {
  ref.watch(refreshProvider);
  final api = ref.watch(staffApiProvider);
  final staff = await ref.watch(staffProvider.future);
  final got = await Future.wait<Object?>([
    api.stats(),
    if (staff.can('drivers.view')) api.reviewCounts() else Future.value(),
    if (staff.can('support.view')) api.openSos() else Future.value(),
  ]);
  return HomeData(stats: got[0]! as Stats, reviews: got[1] as Map<ReviewStage, int>?, openSos: got[2] as int?);
});

final campaignsProvider = FutureProvider.autoDispose<List<Campaign>>((ref) {
  ref.watch(refreshProvider);
  return ref.watch(staffApiProvider).campaigns();
});

final driverInfoProvider = FutureProvider.autoDispose.family<DriverInfo, String>((ref, id) {
  ref.watch(refreshProvider);
  return ref.watch(staffApiProvider).driver(id);
});

final tripInfoProvider = FutureProvider.autoDispose.family<TripInfo, String>((ref, id) {
  ref.watch(refreshProvider);
  return ref.watch(staffApiProvider).trip(id);
});
