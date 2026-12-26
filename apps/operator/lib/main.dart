import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

import 'app.dart';

/// Tamil Taxi Operator: for car owners. It always uses the API (there is no mock mode).
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  // The Google Maps key is not set up for this app: the map uses the CARTO tiles.
  GoogleMapsConfig.enabled = false;
  final session = await ApiSession.load();
  final installed = await InstalledApp.load(PushApp.operator);
  runApp(
    ProviderScope(
      retry: apiRetry,
      overrides: [
        apiClientProvider.overrideWithValue(ApiClient(baseUrl: kApiBaseUrl, session: session)),
        installedAppProvider.overrideWithValue(installed),
      ],
      child: const OperatorApp(),
    ),
  );
}
