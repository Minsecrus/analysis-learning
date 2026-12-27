"""Package the reader for file:// and static hosting. Only one proof board is loaded on entry."""
import json
from copy import deepcopy
import shutil
import re
from pathlib import Path
from lxml import html

root = Path(__file__).resolve().parents[1]
src, content, out = root/'src', root/'content', root/'reader'
def read(path):
    return path.read_text(encoding='utf-8-sig')
def load(name):
    return json.loads(read(content/(name+".json")))
def dump(data):
    return json.dumps(data,ensure_ascii=False,separators=(',',':'))
def save(name,text):
    (out/name).write_text(text,encoding="utf-8",newline="\n")
def classes(element,name):
    return element.xpath('.//*[contains(concat(" ",normalize-space(@class)," "), " '+name+' ")]')
def index_text(node):
    return re.sub(r'\s+', ' ', node.text_content()).strip()

# Adapt SVG strokes and fills at build time. Leave the supplied diagrams intact
# and keep highlights distinct from guides, shaded areas and draggable points.
svg_palette = {
    "#87582f":"#707070",  # arrows
    "#183841":"#262626", "#627c84":"#707070", "#764714":"#404040",
    "#b84a42":"#000000", "#b78a50":"#888888", "#a1b1b5":"#a8a8a8",
    "#fbf7e9":"#ededed", "#f8e7c7":"#cccccc", "#faedd5":"#dbdbdb",
    "#e8eced":"#e8e8e8", "#faf7ee":"#f5f5f5", "#faeed7":"#d3d3d3",
    "#d38f8a":"#777777", "#d4918c":"#777777",  # unmatched area
}
ink = re.compile(r"""((?:stroke|fill)=['"])(#[0-9a-fA-F]{6})(?=['"])""")
figure_text = {
    '7.3': {'红色部分':'深灰色区域','红色为多出的部分':'深灰色区域表示多出的面积'},
    '8.6': {'绿色窄带':'阴影窄带'},
    '13.5': {'图中两个红点':'图中上方虚线段的两个端点'},
    '16.3': {'红色部分':'深灰色区域'},
}
def neutral_board(key,source):
    out = ink.sub(lambda m:m[1]+svg_palette.get(m[2].lower(),m[2]),source)
    for original,replacement in figure_text.get(key,{}).items():
        out = out.replace(original,replacement)
    return out

catalog = load('catalog')
maps = load('maps')
assert maps.keys()=={key for key,*_ in catalog if '.' not in key}
guides,previous = {},load("prerequisites")
for group in [str(n) for n in range(1,19)]+["A"]:
    part=load(group)
    assert all(key.startswith(group+'.') for key in part)
    guides.update(part)
keys = [r[0] for r in catalog if '.' in r[0]]
assert len(keys)==139 and guides.keys()==previous.keys()==set(keys)
for key,row in guides.items():
    assert set(row)=={'q','intro','key','example','ask','answer'}
    assert all(isinstance(v,str) and v.strip() and v.count('$')%2==0 for v in row.values()), key
    assert all(keys.index(p)<keys.index(key) and label for p,label in previous[key]), key

(out/'units').mkdir(parents=True,exist_ok=True)
shutil.copytree(src,out,dirs_exist_ok=True,ignore=shutil.ignore_patterns("glyphs.svg","*.woff2","Font-LICENSE.txt"))
shutil.copytree(root/'vendor',out/'vendor',dirs_exist_ok=True)
save("index.html",read(src/'index.html').replace('<!-- SVG_GLYPHS -->',read(src/'art/glyphs.svg')))
items,search,links,targets=[],[],[],set()
counts = dict(cards=0,formulas=0,illustrations=0)
notes={}
for p in (content/'notes').glob('*.json'):
    notes.update(json.loads(read(p)))
assert set(notes)=={r[0] for r in catalog}, set(r[0] for r in catalog)-set(notes)

def overview(key,tree):
    # A local letter points at a synthesis in the overview. A page/node
    # reference inserts a specific intermediate proof from the level below.
    local={a.get('data-node'):[l.get('href').split('/')[1] for l in classes(a,'mapref')]
           for a in classes(tree,'card')}
    children={k for k,_,g,_ in catalog if (k.startswith('C') if key=='B' else '.' in k and 'C'+g==key)}
    seen,referenced,rows=set(),set(),[]
    for layer in maps[key]:
        assert 1<=len(layer)<=3
        row=[]
        for node,parents,name,step in layer:
            parents=parents.split()
            assert name and step and not set(parents)-seen and len(set(parents))==len(parents),(key,node,parents)
            assert node not in seen and node not in [n['key'] for n in row],(key,node)
            if node in local:
                refs=local[node]
                proof=key+'/'+node
                note=notes[key][node]
            else:
                page,anchor=node.split('/')
                assert page in children,(key,node)
                refs=[page]
                proof=node
                note=notes[page][anchor]
            referenced.update(refs)
            links.append((key,proof))
            row.append(dict(key=node,parents=parents,title=name,step=step,refs=refs,proof=proof,note=note))
        rows.append(row)
        seen.update(n['key'] for n in row)
    assert local.keys()<=seen and children<=referenced,(key,local.keys()-seen,children-referenced)
    return rows

for key,title,chapter,subtitle in catalog:
    frag = neutral_board(key,read(content/'sections'/(key+'.html')))
    tree=html.fragment_fromstring(frag,create_parent=True)
    assert not tree.xpath('.//script|.//iframe|.//object|.//embed')
    for el in tree.iter():
        for attr,value in el.attrib.items():
            if attr.startswith("on") or (attr in ('href','src','xlink:href') and not value.startswith('#')):
                raise ValueError((key,el.tag,attr,value))
    known=set(tree.xpath('.//*[@id]/@id'))
    for ref in tree.xpath('.//use/@href'):
        assert ref[1:] in known or re.fullmatch(r'#p\d+',ref), (key,ref)
    for a in tree.xpath('.//a'):
        assert a.get('href').startswith('#/'), a.attrib
        links.append((key,a.get('href')[2:]))
    # Sidebar labels reuse the actual SVG math, leaving the plain labels searchable.
    captions = {}
    for a in classes(tree,'card'):
        t = deepcopy(classes(a,'trace-btn')[0])
        for link in t.xpath('.//a'): link.drop_tag()
        assert not t.xpath('.//a|.//*[@id]')
        captions[a.get('data-node')]=''.join(html.tostring(c,encoding='unicode') for c in t)
    # A result may belong to a unit that has never been loaded. Its title must
    # only use the #p glyphs in index.html, not the unit's own #m definitions.
    defs = {g.get('id'):g for g in tree.xpath('.//defs/g[@id]')}
    def inline_symbol(match):
        group = deepcopy(defs[match[1]])
        del group.attrib['id']
        return html.tostring(group,encoding="unicode",with_tail=False)
    search_titles = {node:re.sub(r'<use href="#(m\d+)"></use>',inline_symbol,caption)
                     for node,caption in captions.items()}
    assert all('href="#m' not in t for t in search_titles.values()),key
    formulas=tree.xpath('.//*[@data-tex]')
    counts['formulas']+=len(formulas)
    counts['illustrations']+=len(classes(tree,'fig'))
    for t in formulas:
        for child in list(t): t.remove(child)
        t.text=' '+t.get('data-tex')+' '
    guide=guides.get(key)
    card_list=[]
    for article in classes(tree,'card'):
        node = article.get('data-node')
        assert node
        targets.add(key+'/'+node)
        caption = article.get('aria-label').strip()
        explanation = notes[key][node]
        assert len(explanation)>18 and explanation.count('$')%2==0
        card_list.append([node,caption,explanation,captions[node]])
        search.append([key,node,caption,index_text(article),explanation,search_titles[node]])
    assert len(card_list)==len(notes[key])
    counts['cards']+=len(card_list)
    search.append([key,'',title,' '.join([subtitle,index_text(classes(tree,'assume')[0]),*(guide or {}).values()]),guide['q'] if guide else '',None])
    items.append(dict(id=key,title=title,group=chapter,sub=subtitle))
    payload=dict(html=frag,guide=guide,related=previous.get(key,[]),nodes=card_list)
    if key in maps:
        payload['graph']=overview(key,tree)
    save('units/'+key+'.js', 'window.loadLesson('+dump(key)+','+dump(payload)+');\n')
for key,target in links: assert target in targets,(key,target)
save('catalog.js','window.CATALOG='+dump(items)+';\n')
save('search-data.js','window.SEARCH_DATA='+dump(search)+';\n')
assert counts==dict(cards=1033,formulas=9436,illustrations=43),counts
print(len(items),'pages,',len(guides),'study guides,',len(links),'cross-references,',counts)
