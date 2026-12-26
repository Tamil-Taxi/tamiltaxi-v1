import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/paged_list.dart';
import '../data/staff_api.dart';

/// Email and password, the same sign-in as the admin panel (an owner sets it in Team › Staff).
class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key});

  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _isBusy = false;
  bool _isHidden = true;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _signIn() async {
    if (_isBusy) return;
    if (_email.text.trim().isEmpty || _password.text.isEmpty) {
      setState(() => _error = 'Enter your email and password');
      return;
    }
    setState(() {
      _isBusy = true;
      _error = null;
    });
    try {
      // The app then replaces this screen (TeamApp listens to the session).
      await ref.read(staffApiProvider).signIn(_email.text.trim(), _password.text);
      TextInput.finishAutofillContext();
    } on Exception catch (e) {
      if (mounted) setState(() => _error = errorText(e));
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    InputDecoration field(String label, {Widget? suffix}) => InputDecoration(labelText: label, suffixIcon: suffix);
    return Scaffold(
      backgroundColor: TtColors.surface,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(TtSpacing.xl),
            child: AutofillGroup(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Image.asset('assets/brand/logo.png', height: 110),
                  const SizedBox(height: TtSpacing.xl),
                  Text('Team sign in', style: t.h1, textAlign: TextAlign.center),
                  const SizedBox(height: 4),
                  Text(
                    'Use your admin panel email and password',
                    style: t.bodySmall.copyWith(color: TtColors.navy500),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: TtSpacing.xl),
                  TextField(
                    key: const ValueKey('email'),
                    controller: _email,
                    decoration: field('Email'),
                    keyboardType: TextInputType.emailAddress,
                    textInputAction: TextInputAction.next,
                    autocorrect: false,
                    autofillHints: const [AutofillHints.username],
                  ),
                  const SizedBox(height: TtSpacing.m),
                  TextField(
                    key: const ValueKey('password'),
                    controller: _password,
                    obscureText: _isHidden,
                    decoration: field(
                      'Password',
                      suffix: IconButton(
                        tooltip: _isHidden ? 'Show password' : 'Hide password',
                        onPressed: () => setState(() => _isHidden = !_isHidden),
                        icon: Icon(_isHidden ? Symbols.visibility_rounded : Symbols.visibility_off_rounded),
                      ),
                    ),
                    textInputAction: TextInputAction.done,
                    autofillHints: const [AutofillHints.password],
                    onSubmitted: (_) => _signIn(),
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: TtSpacing.m),
                    Text(_error!, style: t.bodySmallMedium.copyWith(color: TtColors.error)),
                  ],
                  const SizedBox(height: TtSpacing.xl),
                  TtButton(label: 'Sign in', loading: _isBusy, onPressed: _signIn),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
