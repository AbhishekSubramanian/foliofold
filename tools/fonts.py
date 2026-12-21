"""Refresh glyph metrics from the supplied, already named typefaces."""
from pathlib import Path
from fontTools.ttLib import TTFont
import json
fonts={}
for key in 'rbid':
    obj=TTFont('assets/'+key+'.ttf')
    fonts[key]={chr(n):[obj.getGlyphID(g),round(obj['hmtx'][g][0]*1000/obj['head'].unitsPerEm)] for n,g in obj.getBestCmap().items() if n<65536}
Path('assets/widths.json').write_text(json.dumps(fonts,separators=(',',':')))
