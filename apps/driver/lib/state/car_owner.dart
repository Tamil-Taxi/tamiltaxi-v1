import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

/// The car owner this driver drives for, and invites to answer (Account › Car owner, the banner on Home). Mock mode:
/// none.
final carOwnerProvider = FutureProvider.autoDispose<CarOwnerInfo>((ref) async {
  if (!ref.watch(isLiveApiProvider)) return const CarOwnerInfo();
  return ref.read(liveJobsProvider).carOwner();
});
