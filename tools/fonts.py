#!/usr/bin/env python3
"""Subsets the fonts in art_sources/fonts to game/assets/fonts (woff2).
Latin fonts keep Basic Latin plus a few signs; Reggae One keeps only the Japanese characters the game uses.
Run after adding Japanese text: python3 tools/fonts.py   (needs: pip install fonttools brotli)
--check: only checks that every Japanese character in the game is in glyphs.txt (tools/verify.sh)."""
import glob, re, shutil, subprocess, sys
OUT = 'game/assets/fonts'; SRC = 'art_sources/fonts'
text = ''.join(open(f, encoding='utf8').read() for f in glob.glob('game/js/*.js') + ['game/index.html', 'tools/cover.html'] if glob.glob(f))
jp = sorted(set(re.findall(r'[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]', text)))
if '--check' in sys.argv:
    have = set(open(f'{OUT}/glyphs.txt', encoding='utf8').read())
    miss = [c for c in jp if c not in have]
    print('fonts: missing ' + ''.join(miss) + ' (run python3 tools/fonts.py)' if miss else f'fonts: all {len(jp)} Japanese characters are there')
    sys.exit(1 if miss else 0)
LATIN = 'U+0020-007E,U+00D7,U+2013,U+2014,U+2019,U+2022,U+2026,U+2190-2193,U+00B7'
def sub(src, dst, **kw):
    args = ['pyftsubset', f'{SRC}/{src}', f'--output-file={OUT}/{dst}', '--flavor=woff2', '--layout-features=*']
    args += [f'--{k}={v}' for k, v in kw.items()]
    subprocess.run(args, check=True)
sub('Shrikhand-Regular.ttf', 'Shrikhand.woff2', unicodes=LATIN)
sub('Barlow-Medium.ttf', 'Barlow-Medium.woff2', unicodes=LATIN)
sub('Barlow-Bold.ttf', 'Barlow-Bold.woff2', unicodes=LATIN)
sub('BarlowCondensed-SemiBold.ttf', 'BarlowCondensed-SemiBold.woff2', unicodes=LATIN)
sub('DSEG7Classic-Bold.ttf', 'DSEG7.woff2', unicodes='U+0020-005A')
open(f'{OUT}/glyphs.txt', 'w', encoding='utf8').write(''.join(jp))
sub('ReggaeOne-Regular.ttf', 'ReggaeOne.woff2', text=''.join(jp) + '0123456789 !?')
for f in glob.glob(f'{SRC}/OFL-*.txt'): shutil.copy(f, OUT)
print(f'fonts: wrote {OUT} with {len(jp)} Japanese characters')
