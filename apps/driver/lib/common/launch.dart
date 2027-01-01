import 'package:flutter/widgets.dart';
import 'package:share_plus/share_plus.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart' show trNow;
import 'package:url_launcher/url_launcher.dart';

/// Opens the phone dialer with [phone] (a customer, the emergency contact or 112).
/// Shows a snack when there is no number or no dialer.
Future<void> dialNumber(BuildContext context, String phone, {String? name}) async {
  final number = phone.replaceAll(RegExp(r'[^\d+]'), '');
  if (number.isEmpty) {
    showTtSnack(context, name == null ? 'No phone number' : 'No phone number for $name');
    return;
  }
  var opened = false;
  try {
    opened = await launchUrl(Uri(scheme: 'tel', path: number));
  } catch (_) {
    opened = false;
  }
  if (!opened && context.mounted) showTtSnack(context, 'Could not open the dialer. Call $number');
}

/// Turn-by-turn navigation to [to] in Google Maps (or the browser). The app itself never calls a
/// routing API on a timer.
Future<void> openNavigation(BuildContext context, LatLng to) async {
  final uri = Uri.https('www.google.com', '/maps/dir/', {
    'api': '1',
    'destination': '${to.latitude},${to.longitude}',
    'travelmode': 'driving',
  });
  var opened = false;
  try {
    opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {
    opened = false;
  }
  if (!opened && context.mounted) showTtSnack(context, 'Could not open Google Maps');
}

Future<bool> _launch(Uri uri) async {
  try {
    return await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {
    return false;
  }
}

/// A link from the admin (a popup's button): WhatsApp opens a WhatsApp link, the browser anything else.
Future<void> openLink(BuildContext context, String url) async {
  final uri = Uri.tryParse(url);
  final opened = uri != null && await _launch(uri);
  if (!opened && context.mounted) showTtSnack(context, 'Could not open the link');
}

/// The app's Google Play listing ([url]), to update it.
Future<void> openStoreListing(BuildContext context, String url) async {
  final opened = url.isNotEmpty && await _launch(Uri.parse(url));
  if (!opened && context.mounted) showTtSnack(context, 'Could not open Google Play. Update Tamil Taxi Driver there.');
}

/// The driver app on Google Play.
const kDriverAppLink = 'https://play.google.com/store/apps/details?id=com.tamiltaxi.driver';

/// Refer a driver: the phone's share sheet with the app's link (no code, no reward), in the app's language.
Future<void> shareDriverApp(BuildContext context) async {
  final invite = trNow('Drive with Tamil Taxi: 0% commission, no subscription. Get the driver app:');
  try {
    await SharePlus.instance.share(ShareParams(text: '$invite\n$kDriverAppLink'));
  } catch (_) {
    if (context.mounted) showTtSnack(context, 'Could not open share options');
  }
}

/// A WhatsApp chat with [phone] (support), through wa.me so it also works from the browser.
Future<void> openWhatsAppChat(BuildContext context, String phone) async {
  final digits = phone.replaceAll(RegExp(r'\D'), '');
  if (digits.isEmpty) {
    showTtSnack(context, 'No WhatsApp number');
    return;
  }
  final opened = await _launch(Uri.parse('https://wa.me/$digits'));
  if (!opened && context.mounted) showTtSnack(context, 'Could not open WhatsApp. Message $phone');
}

/// WhatsApp's "send to…" picker with [text]; the wa.me page when the app isn't there.
Future<void> shareOnWhatsApp(BuildContext context, String text) async {
  final encoded = Uri.encodeComponent(text);
  var opened = await _launch(Uri.parse('whatsapp://send?text=$encoded'));
  if (!opened) opened = await _launch(Uri.parse('https://wa.me/?text=$encoded'));
  if (!opened && context.mounted) showTtSnack(context, 'WhatsApp is not installed');
}

/// The SMS app with [body], for the driver to pick who to send it to.
Future<void> shareBySms(BuildContext context, String body) async {
  // Encoded by hand: Uri(queryParameters:) writes spaces as "+", which some SMS apps show literally.
  final opened = await _launch(Uri.parse('sms:?body=${Uri.encodeComponent(body)}'));
  if (!opened && context.mounted) showTtSnack(context, 'Could not open Messages');
}
