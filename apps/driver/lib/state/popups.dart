import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

/// The admin's popups for this driver (6j, `GET /drivers/me/popups`): their home city and status, approved or still
/// waiting. Fetched once a start; Home shows one. Mock mode and failures: none.
final driverPopupsProvider = FutureProvider<List<Promo>>((ref) async {
  if (!ref.watch(isLiveApiProvider)) return const [];
  try {
    return popupsFromJson(await ref.watch(apiClientProvider).get('/drivers/me/popups'));
  } catch (e) {
    debugPrint('Popups unavailable: $e');
    return const [];
  }
});
