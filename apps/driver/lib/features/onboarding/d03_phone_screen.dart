import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart' hide Text;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart';
import 'package:tamiltaxi_sms_otp/tamiltaxi_sms_otp.dart';
import 'package:tamiltaxi_whatsapp_otp/tamiltaxi_whatsapp_otp.dart';

import '../../common/showcase.dart';
import '../../router/routes.dart';
import '../../state/driver_account.dart';
import '../../state/driver_location.dart';
import '../../state/live_helpers.dart';
import 'widgets/signup_widgets.dart';

/// D-03a Phone number: +91 input; "Send OTP" (enabled at 10 digits) → D-03b. The phone's location is checked first:
/// no code (each costs money) goes to a new driver where Tamil Taxi doesn't run.
class D03PhoneScreen extends ConsumerStatefulWidget {
  const D03PhoneScreen({super.key, this.signup = true, this.showcase = false});

  final bool signup;

  /// Opened on its own from the Design gallery: render seed state, start no timers.
  final bool showcase;

  @override
  ConsumerState<D03PhoneScreen> createState() => _D03PhoneScreenState();
}

class _D03PhoneScreenState extends ConsumerState<D03PhoneScreen> {
  late final TextEditingController _phone = TextEditingController(text: widget.showcase ? '98940 56721' : '');
  late final TapGestureRecognizer _terms = TapGestureRecognizer()..onTap = () => context.push(Routes.legal('terms'));
  late final TapGestureRecognizer _privacy = TapGestureRecognizer()
    ..onTap = () => context.push(Routes.legal('privacy'));
  bool _sending = false;

  String get _digits => PhoneInput.digitsOf(_phone.text);

  @override
  void dispose() {
    _phone.dispose();
    _terms.dispose();
    _privacy.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (widget.showcase) return showTtSnack(context, kPreviewNote);
    if (_digits.length != 10 || _sending) return;
    final formatted = '${_digits.substring(0, 5)} ${_digits.substring(5)}';
    final live = ref.read(isLiveApiProvider);
    setState(() => _sending = true);
    LatLng? at;
    if (live) {
      if (!await _locationAllowed()) {
        if (mounted) setState(() => _sending = false);
        return;
      }
      at = await _position();
      if (!mounted) return;
    }
    try {
      // The code comes on WhatsApp, which hands it straight to D-03b once it knows the app is waiting for one; when
      // WhatsApp can't take it, the API sends it by SMS and Play services offers it (one tap on Allow).
      await WhatsAppOtp.expectCode();
      await SmsOtp.expectCode();
      // The API wants +91 and 10 digits; the seed repository takes the formatted number.
      await ref.read(driverRepositoryProvider).sendOtp(live ? apiPhone(formatted) : formatted, at: at);
    } on Exception catch (e) {
      if (!mounted) return;
      setState(() => _sending = false);
      if (e is ApiException && e.code == 'OUTSIDE_SERVICE_AREA') {
        await _showNotServed();
      } else {
        showTtSnack(context, userMessage(e));
      }
      return;
    }
    if (!mounted) return;
    setState(() => _sending = false);
    if (widget.signup) {
      ref.read(signupProvider.notifier).update((d) => d.copyWith(phone: formatted));
    }
    context.push(Routes.otp(phone: formatted, signup: widget.signup));
  }

  /// Asks for the location permission; false (with what to do) when it is refused or Location is off.
  Future<bool> _locationAllowed() async {
    final locator = ref.read(driverLocatorProvider);
    final (String, LocationFix)? problem = switch (await locator.access(ask: true)) {
      LocationAccess.serviceOff => ('Turn on Location to continue', LocationFix.locationSettings),
      LocationAccess.denied => ('Allow location to continue', LocationFix.none),
      LocationAccess.deniedForever => ('Allow location to continue', LocationFix.appSettings),
      // The approximate location is enough to know the town.
      LocationAccess.granted || LocationAccess.approximate || LocationAccess.unknown => null,
    };
    if (problem == null || !mounted) return problem == null;
    final (message, fix) = problem;
    showTtSnack(
      context,
      message,
      actionLabel: fix == LocationFix.none ? null : 'Settings',
      onAction: fix == LocationFix.none ? null : () => locator.openSettings(fix),
    );
    return false;
  }

  /// Where the phone is: a fix from the last 10 minutes, else a new one. Null when it can't be found (indoors): the code
  /// is sent anyway, and going online checks the area again.
  Future<LatLng?> _position() async {
    final locator = ref.read(driverLocatorProvider);
    final last = await locator.lastKnownFix();
    if (last != null && DateTime.now().difference(last.at) < const Duration(minutes: 10)) return last.point;
    try {
      return (await locator.currentFix()).point;
    } catch (_) {
      return last?.point;
    }
  }

  Future<void> _showNotServed() {
    final cities = (ref.read(serviceCitiesProvider).value ?? const <ServiceCity>[]).map((c) => c.name).join(', ');
    return showDialog<void>(
      context: context,
      builder: (ctx) => TtDialog(
        icon: Symbols.location_off_rounded,
        title: "Tamil Taxi isn't running in your area yet",
        message: cities.isEmpty ? 'Sign up when we start in your area.' : 'Now running in: $cities',
        actions: [TtButton(label: 'OK', onPressed: () => Navigator.of(ctx).pop())],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    // Kept loaded for [_showNotServed].
    ref.watch(serviceCitiesProvider);
    return Scaffold(
      backgroundColor: TtColors.surface,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AuthHeader(
            title: widget.signup ? 'Enter your mobile number' : 'Welcome back',
            subtitle: Text(
              widget.signup
                  ? "We'll send you a 6-digit OTP"
                  : "Log in with your registered number. We'll send a 6-digit OTP",
              style: t.body.copyWith(color: TtColors.navy300),
            ),
          ),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(TtSpacing.l, TtSpacing.xl, TtSpacing.l, TtSpacing.l),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  PhoneInput(
                    controller: _phone,
                    label: 'Mobile number',
                    autofocus: !widget.showcase,
                    onChanged: (_) => setState(() {}),
                    onSubmitted: (_) => _send(),
                  ),
                  const SizedBox(height: TtSpacing.s),
                  Text('Use the number linked to your UPI for faster payouts',
                      style: t.caption.copyWith(color: TtColors.navy500)),
                  const SizedBox(height: TtSpacing.s),
                  Text('We check your location first, to see that Tamil Taxi runs in your area.',
                      style: t.caption.copyWith(color: TtColors.navy500)),
                ],
              ),
            ),
          ),
          BottomActions(
            children: [
              TtButton(
                label: 'Send OTP',
                loading: _sending,
                onPressed: _digits.length == 10 ? _send : null,
              ),
              const SizedBox(height: TtSpacing.xs),
              // Inline links (as on P-03): 48 px link boxes in a Wrap left a big gap when "Privacy Policy" wrapped.
              Padding(
                padding: const EdgeInsets.symmetric(vertical: TtSpacing.s),
                child: Text.rich(
                  TextSpan(
                    style: t.caption.copyWith(color: TtColors.navy500),
                    children: [
                      const TextSpan(text: 'By continuing, you agree to the '),
                      TextSpan(text: 'Driver Terms', recognizer: _terms, style: _linkStyle),
                      const TextSpan(text: ' & '),
                      TextSpan(text: 'Privacy Policy', recognizer: _privacy, style: _linkStyle),
                    ],
                  ),
                  textAlign: TextAlign.center,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

const _linkStyle = TextStyle(color: TtColors.coral600, fontWeight: FontWeight.w600);
