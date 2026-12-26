import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';

import 'app.dart';

/// Tamil Taxi Team: the internal app for staff. It always uses the API (there is no mock mode).
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  final session = await ApiSession.load();
  final api = ApiClient(baseUrl: kApiBaseUrl, session: session);
  final push = await TtPush.create(api, app: PushApp.team);
  final installed = await InstalledApp.load(PushApp.team);
  runApp(
    ProviderScope(
      retry: apiRetry,
      overrides: [
        apiClientProvider.overrideWithValue(api),
        pushProvider.overrideWithValue(push),
        installedAppProvider.overrideWithValue(installed),
      ],
      child: const TeamApp(),
    ),
  );
}
