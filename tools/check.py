"""Validate exports using independent parsers. Needs PyMuPDF and lxml."""
from pathlib import Path
from lxml import etree as ET,html
import fitz,sys,zipfile,re,json
def strip(s):return re.sub(r'\s','',s)
p=Path(sys.argv[1]);expected=strip((p/'ref.txt').read_text())
book=fitz.open(p/'book.pdf')
ps=[];hits=0
for i,pg in enumerate(book,1):
    lines=pg.get_text('dict',flags=3)['blocks']
    for b in lines:
        for l in b['lines']:
            for s in l['spans']:
                if s['origin'][1]>540:assert s['text']==str(i);continue
                assert 5<s['bbox'][0] and s['bbox'][2]<=296 and s['bbox'][1]>=0 and s['bbox'][3]<536,(i,s)
                ps.append(s['text'])
    for link in pg.get_links():assert int(link['page'])>=0;hits+=1
    pix=pg.get_pixmap(matrix=fitz.Matrix(.8,.8))
def compare(x,spacing=False):
 if spacing:
    def normal(y):return re.sub(r'-\s+', '-',re.sub(r'\s+',' ',y).strip())
    assert normal(x)==normal((p/'ref.txt').read_text()),'Word boundary differs between transcript and edition'
 a=strip(x)
 if a!=expected:
    j=next((j for j in range(min(len(a),len(expected))) if a[j]!=expected[j]),min(len(a),len(expected)))
    raise ValueError((len(expected),len(a),j,a[j-20:j+14],expected[j-20:j+14]))
compare(''.join(ps))
with zipfile.ZipFile(p/'book.epub') as ep:
    assert ep.testzip() is None and ep.infolist()[0].filename=='mimetype' and ep.infolist()[0].compress_type==0
    opf=ET.fromstring(ep.read('OPS/book.opf'))
    paths={f.get('id'):f.get('href') for f in opf.findall('.//{*}item')}
    for x in paths.values():
        body=ep.read('OPS/'+x)
        if x.endswith(('.xhtml','.ncx')):
            dom=ET.fromstring(body)
            for el in dom.iter():
                for k in ['href','src']:
                    if k in el.attrib:assert el.get(k) in paths.values()
    ctrl=[paths[e.get('idref')] for e in opf.findall('.//{*}itemref')]
    compare('\n'.join(''.join(ET.fromstring(ep.read('OPS/'+x)).find('{*}body').itertext()) for x in ctrl),True)
doc=html.fromstring((p/'book.html').read_text())
compare('\n'.join(a.text_content() for a in doc.xpath('//main/section')),True)
assert len(ctrl)==len(doc.xpath('//main/section'))==len(book.get_toc())
print('PASS',p,len(book),'PDF pages,',len(ctrl),'sections,',hits,'links,',len(expected),'non-space characters in all outputs')
