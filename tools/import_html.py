"""Import the user's 159-board edition. Keep the source file untouched."""
import json
import re
import sys
from pathlib import Path
from lxml import html, etree

root = Path(__file__).resolve().parents[1]
art = root / "src/art"
content = root / "content"
art.mkdir(exist_ok=True)
(content / "sections").mkdir(exist_ok=True)
text = Path(sys.argv[1]).read_text(encoding="utf-8-sig")
doc = html.fromstring(text)
js = doc.xpath("//script")[0].text
catalog = json.JSONDecoder().raw_decode(js.split("const toc=",1)[1])[0]
fragments = re.findall(r'<section class="page"[^>]*>.*?</section>', text, re.S)
if len(fragments) != len(catalog) or len(fragments) != 159:
    raise ValueError("Expected the 159-page inline SVG edition.")
def write(path, data):
    path.write_text(data,encoding='utf-8',newline='\n')

def tag(node):
    return etree.tostring(node,encoding="unicode",method="html",with_tail=False)

style = text.splitlines()
assert style[103].startswith(".page{") and "diagram-live" in style[326]
# Board geometry and formulas only. The reader and navigation have their own CSS.
css = "\n".join(style[4:126] + style[279:294] + style[294:301] + style[313:334])
css = css.replace("<style>","").replace(".column .card .fig{","@media screen{\n .column .card .fig{")
css = re.sub(r'--sans:.*?;--song:.*?;', '--sans:var(--font);--song:var(--font);', css)
assert css.count("{")==css.count("}")
write(art / 'board.css',css)

# Only the two geometry widgets from this specific edition are retained.
geom = js.split("/* Geometry lives",1)[1].split("*/",1)[1].strip()
assert geom.startswith("(()=>{") and geom.endswith("})();")
write(art / "geometry.js","window.bindGeometry = "+geom[:-3]+"\n")
defs = {n.get('id'):tag(n) for n in doc.xpath('//body/svg/defs/*')}
glyphs = ''.join(node for k,node in defs.items() if k.startswith('p'))
write(art / "glyphs.svg",'<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'+glyphs+'</defs></svg>')
for (key,title,group,sub),frag in zip(catalog, fragments,strict=True):
    assert f'data-sec="{key}"' in frag
    keys = dict.fromkeys(re.findall(r"""href=['"]#(m[0-9]+)['"]""", frag))
    symbols = ''.join(defs[k] for k in keys)
    svg = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'+symbols+'</defs></svg>'
    frag = re.sub(r'<a class="(mapref|ref)" href="#s([^"]+)" data-node="([^"]+)"',
                  lambda m: f'<a class="{m[1]}" href="#/{m[2].replace("-", ".")}/{m[3]}" data-node="{m[3]}"',frag)
    # Line breaks separate independently authored proof blocks without touching layout.
    frag = frag.replace('<article class=', '\n<article class=')
    write(content/'sections'/f'{key}.html', svg+'\n'+frag+'\n')
write(content/'catalog.json',json.dumps(catalog,ensure_ascii=False,indent=2))
print(len(fragments), 'sections,',len(defs),'vector definitions')
