import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import 'data/operator_api.dart';
import 'features/shell.dart';
import 'features/sign_in_screen.dart';

/// Sign-in while there is no session, else the tabs. A rejected token comes back here from any screen.
class OperatorApp extends ConsumerStatefulWidget {
  const OperatorApp({super.key});

  @override
  ConsumerState<OperatorApp> createState() => _OperatorAppState();
}

class _OperatorAppState extends ConsumerState<OperatorApp> {
  final _navigator = GlobalKey<NavigatorState>();
  late final ApiSession _session = ref.read(apiClientProvider).session;

  @override
  void initState() {
    super.initState();
    _session.tokenChanges.addListener(_onSession);
  }

  @override
  void dispose() {
    _session.tokenChanges.removeListener(_onSession);
    super.dispose();
  }

  void _onSession() {
    if (!mounted) return;
    ref.invalidate(operatorProvider);
    _navigator.currentState?.popUntil((r) => r.isFirst);
    setState(() {});
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Tamil Taxi Operator',
    debugShowCheckedModeBanner: false,
    theme: TtTheme.light(),
    themeMode: ThemeMode.light,
    navigatorKey: _navigator,
    home: _session.isLoggedIn ? const Shell() : const SignInScreen(),
  );
}
