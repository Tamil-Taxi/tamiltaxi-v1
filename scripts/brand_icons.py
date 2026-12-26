#!/usr/bin/env python3
"""Builds an app's logo, launcher icons and splash pictures from its master logo in docs/design/assets/logo/.

    python3 scripts/brand_icons.py passenger                  # from docs/design/assets/logo/tamil-taxi.png
    python3 scripts/brand_icons.py driver                     # from docs/design/assets/logo/tamil-taxi-driver.png
    python3 scripts/brand_icons.py team                       # the staff app: the rider logo in white on navy
    python3 scripts/brand_icons.py operator                   # the car owners' app: the rider logo in white on coral
    python3 scripts/brand_icons.py passenger --from art.png   # first make the master from new art (trimmed, opaque)

The logo is the "Clean White" Tamil Taxi logo (13 Oct 2026): navy car and தமிழ், coral pin and TAXI, on a transparent
background, made with ChatGPT from the owner's brand board (the art stays local in docs/private/brand/). It copies
the master to apps/<app>/assets/brand/logo.png (the in-app logo), writes the 512 px Play Store icon to
docs/design/assets/app-icon/, and under apps/<app>/android/app/src/main/res/:

- mipmap-*/ic_launcher_bg.png: plain white (adaptive icon background, 108 dp).
- mipmap-*/ic_launcher_foreground.png: the logo, 47 % of the 108 dp canvas wide, inside the area every launcher mask
  shows. mipmap-*/ic_launcher_monochrome.png: the same, one colour (Android 13 themed icons; the logo's white
  details stay open).
- mipmap-*/ic_launcher.png: the legacy icon (Android 7 and older): the logo on a white rounded square.
- drawable-xxxhdpi/splash_icon.png: Android 12+ system splash, 288 dp at 4x, the logo 136 dp wide or less (it has
  to fit the 192 dp circle: the driver logo, taller with DRIVER under it, is 129 dp). drawable-nodpi/splash_logo.png:
  the same logo for the older launch_background.xml.

- drawable-*/ic_notification.png: the status-bar and notification icon (pushes, the driver's location and offer
  notifications), 24 dp: the logo's car and pin in white, without the lettering (unreadable that small). Both apps
  use the rider master's car and pin.

and a copy of the xxxhdpi ic_launcher.png in packages/tamiltaxi_ui/assets/brand/ for the design gallery. Driver
only: apps/driver/assets/brand/tt_icon.png, the floating bubble over other apps (the logo on white, clipped round).

    python3 scripts/brand_icons.py passenger --notification   # only the notification icon
"""
import math
import os
import shutil
import sys

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
GALLERY = {'passenger': 'launcher_rider.png', 'driver': 'launcher_driver.png'}
ASSETS = os.path.join(ROOT, 'docs', 'design', 'assets')
MASTER = {'passenger': 'tamil-taxi', 'driver': 'tamil-taxi-driver', 'team': 'tamil-taxi', 'operator': 'tamil-taxi'}  # docs/design/assets/logo/<name>.png
# The car and pin in the rider master's pixels: the car above the swoosh under it, the pin above the road at its tip.
NOTIFICATION_KEEP = [(0, 0, 120, 450), (120, 0, 640, 415), (640, 0, 750, 405), (700, 0, 845, 342), (845, 0, 980, 291)]
# White logo on a colour of its own, so these can't be mistaken for the rider app: TtColors.navy900 and coral600.
COLOURED = {'team': (30, 41, 59, 255), 'operator': (216, 67, 21, 255)}
SPLASH_DP = 136  # logo width on both native splashes and on P-01 / D-01, or less when a tall logo must shrink to fit


def make_logo(art, out):
    """Trim the art to its shapes, make its near-opaque pixels opaque, at most 1024 px, 256 colours."""
    im = Image.open(art).convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v >= 232 else v)
    im.putalpha(a)
    im = im.crop(a.point(lambda v: 255 if v > 8 else 0).getbbox())
    im.thumbnail((1024, 1024), Image.LANCZOS)
    # 256 colours keep this flat art identical at a tenth of the size (~55 KB).
    im.quantize(256, method=Image.Quantize.FASTOCTREE).save(out, optimize=True)
    print(f'logo: {im.width}x{im.height}, {os.path.getsize(out) // 1024} KB')


def fitted(logo, width):
    im = logo.copy()
    return im.resize((round(width), round(width * logo.height / logo.width)), Image.LANCZOS)


def centred(canvas, im):
    canvas.alpha_composite(im, ((canvas.width - im.width) // 2, (canvas.height - im.height) // 2))
    return canvas


def mono(im):
    """One colour where the logo is dark or coloured; its white details become holes."""
    r, g, b, a = im.split()
    lum = Image.merge('RGB', (r, g, b)).convert('L')
    keep = lum.point(lambda v: 255 if v < 215 else 0)
    alpha = Image.composite(a, Image.new('L', im.size, 0), keep)
    out = Image.new('RGBA', im.size, (255, 255, 255, 0))
    out.putalpha(alpha)
    return out


def notification_icons(res):
    """24 dp white car and pin, in the 22 dp live area, at every density."""
    m = mono(Image.open(os.path.join(ASSETS, 'logo', f"{MASTER['passenger']}.png")).convert('RGBA'))
    keep = Image.new('L', m.size, 0)
    for box in NOTIFICATION_KEEP:
        ImageDraw.Draw(keep).rectangle(box, fill=255)
    alpha = Image.composite(m.getchannel('A'), Image.new('L', m.size, 0), keep)
    glyph = Image.new('RGBA', m.size, (255, 255, 255, 0))
    glyph.putalpha(alpha)
    glyph = glyph.crop(alpha.point(lambda v: 255 if v > 8 else 0).getbbox())
    for name, k in DENSITIES.items():
        side = round(24 * k)
        icon = centred(Image.new('RGBA', (side, side), (0, 0, 0, 0)), fitted(glyph, side * 22 / 24))
        icon.save(os.path.join(res, f'drawable-{name}', 'ic_notification.png'), optimize=True)


def main():
    app = sys.argv[1]
    res = os.path.join(ROOT, 'apps', app, 'android', 'app', 'src', 'main', 'res')
    if '--notification' in sys.argv:
        notification_icons(res)
        print(f'{app}: notification icon written')
        return
    master = os.path.join(ASSETS, 'logo', f'{MASTER[app]}.png')
    if '--from' in sys.argv:
        make_logo(sys.argv[sys.argv.index('--from') + 1], master)
    shutil.copyfile(master, os.path.join(ROOT, 'apps', app, 'assets', 'brand', 'logo.png'))
    logo = Image.open(master).convert('RGBA')
    bg, mark = (COLOURED[app], mono(logo)) if app in COLOURED else ((255, 255, 255, 255), logo)
    # Play Store icon: full white square (the store rounds it), the logo two thirds of it wide.
    if app not in COLOURED:  # not on Google Play
        store = centred(Image.new('RGBA', (512, 512), (255, 255, 255, 255)), fitted(logo, 512 * 0.66))
        store.convert('RGB').save(os.path.join(ASSETS, 'app-icon', f'{MASTER[app]}-512.png'), optimize=True)
    for name, k in DENSITIES.items():
        d = os.path.join(res, f'mipmap-{name}')
        side = round(108 * k)
        Image.new('RGBA', (side, side), bg).save(os.path.join(d, 'ic_launcher_bg.png'))
        fg = centred(Image.new('RGBA', (side, side), (0, 0, 0, 0)), fitted(mark, side * 0.47))
        fg.save(os.path.join(d, 'ic_launcher_foreground.png'))
        (fg if app in COLOURED else mono(fg)).save(os.path.join(d, 'ic_launcher_monochrome.png'))
        # Legacy: white rounded square (drawn at 4x for smooth corners) with the logo.
        s = round(48 * k) * 4
        sq = Image.new('RGBA', (s, s), (0, 0, 0, 0))
        mask = Image.new('L', (s, s), 0)
        pad = round(s * 0.04)
        ImageDraw.Draw(mask).rounded_rectangle((pad, pad, s - 1 - pad, s - 1 - pad), radius=round(s * 0.2), fill=255)
        sq.paste(Image.new('RGBA', (s, s), bg), (0, 0), mask)
        centred(sq, fitted(mark, s * 0.66)).resize((s // 4, s // 4), Image.LANCZOS).save(
            os.path.join(d, 'ic_launcher.png'))
    notification_icons(res)
    # The box's diagonal must stay inside the 192 dp circle (a little margin).
    splash_dp = min(SPLASH_DP, math.floor(190 / math.hypot(1, logo.height / logo.width)))
    splash = centred(Image.new('RGBA', (1152, 1152), (0, 0, 0, 0)), fitted(logo, splash_dp * 4))
    splash.save(os.path.join(res, 'drawable-xxxhdpi', 'splash_icon.png'), optimize=True)
    fitted(logo, splash_dp * 4).save(os.path.join(res, 'drawable-nodpi', 'splash_logo.png'), optimize=True)
    if app == 'driver':
        bubble = centred(Image.new('RGBA', (192, 192), (255, 255, 255, 255)), fitted(logo, 192 * 0.6))
        bubble.save(os.path.join(ROOT, 'apps', app, 'assets', 'brand', 'tt_icon.png'))
    if app in GALLERY:
        gallery = os.path.join(ROOT, 'packages', 'tamiltaxi_ui', 'assets', 'brand', GALLERY[app])
        Image.open(os.path.join(res, 'mipmap-xxxhdpi', 'ic_launcher.png')).save(gallery)
    h = round(splash_dp * logo.height / logo.width)
    print(f'{app}: icons and splash written; splash logo {splash_dp} x {h} dp')


if __name__ == '__main__':
    main()
