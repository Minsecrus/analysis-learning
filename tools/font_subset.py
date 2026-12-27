"""Make the offline CJK variable face from an official Adobe SC VF download."""
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
root = Path(__file__).resolve().parents[1]
chars = set(''.join(p.read_text(encoding='utf-8-sig') for folder in ('content','src') for p in (root/folder).rglob('*') if p.suffix in ('.html','.json','.js','.css')))
for a,b in [(0x20,0x7e),(0x2000,0x2070),(0x3000,0x3040),(0xff01,0xff5e)]:
    chars.update(map(chr,range(a,b+1)))
font = TTFont(sys.argv[1],recalcTimestamp=False)
assert 'Source Han Sans SC' in font['name'].getDebugName(1) and 'fvar' in font
missing = [x for x in chars if 0x3400<=ord(x)<=0x9fff and ord(x) not in font.getBestCmap()]
if missing: raise ValueError('Missing ideographs '+''.join(missing))
opt=subset.Options()
opt.name_IDs=['*']
opt.name_languages=['*']
opt.layout_features=['kern','liga','locl','ccmp']
opt.drop_tables.extend(['BASE','vhea','vmtx','VVAR'])
sub=subset.Subsetter(options=opt)
sub.populate(text=''.join(sorted(chars)))
sub.subset(font)
# Use a distinct family name inside the modified subset and retain copyright/license records.
for name in font['name'].names:
    if name.nameID in (1,3,4,6,16,18,21,25) or (name.nameID>=256 and 'Source' in name.toUnicode()):
        string=name.toUnicode().replace('Source Han Sans SC VF','Analysis Reader SC').replace('Source Han Sans SC','Analysis Reader SC').replace('SourceHanSansSC','AnalysisReaderSC').replace('思源黑体','分析读本黑体')
        name.string=string.encode(name.getEncoding())
font.flavor='woff2'
dest=root/'vendor/AnalysisReaderSC.woff2'
font.save(dest)
print('Reader SC',len(font.getBestCmap()),'characters',dest.stat().st_size,'bytes')
