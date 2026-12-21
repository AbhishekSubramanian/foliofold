"""Assemble the network-free client. Run from Foliofold project root."""
import json,base64,subprocess,os,sys,shutil
from pathlib import Path
def base(b):return base64.b64encode(b).decode()
def b(f):return base(Path(f).read_bytes())
def pkg(n):return Path(subprocess.check_output(['node','-p','require.resolve("'+n+'/package.json")']).decode().strip()).parent
pdf=pkg('pdfjs-dist');tess=pkg('tesseract.js-core')
assets=Path('assets');src=Path('src');out=Path('android/app/src/main/assets');out.mkdir(parents=True,exist_ok=True)
exec(Path('tools/join.py').read_text())
eng=Path(os.getenv('FOLIOFOLD_ENG','models/eng.traineddata'))
if not (assets/'sample.pdf').exists():subprocess.run([sys.executable,'tests/fixture.py','build/sample'],check=True);shutil.copyfile('build/sample/book.pdf',assets/'sample.pdf')
licenses=[pdf/'LICENSE',tess/'LICENSE',pdf/'cmaps/LICENSE',*sorted((pdf/'standard_fonts').glob('LICENSE*')),*sorted((pdf/'wasm').glob('LICENSE*'))]
legal='PDF.js 5.6.205 · Mozilla contributors\nTesseract.js Core 7.0.0 · Naptha contributors\nEnglish tessdata_fast · Hewlett-Packard and Google · Apache 2.0\n'+(Path('licenses/eng.txt').read_text() if Path('licenses/eng.txt').exists() else '')+'\n'+'\n'.join(f.name+'\n'+f.read_text(errors='replace') for f in licenses)
worker=(tess/'tesseract-core-lstm.js').read_text()+'\n'+(src/'core.js').read_text()+'''
let engine;
self.onmessage=async ({data})=>{
 try{
 if(data.wasm){engine=tesseract(TesseractCore,data.wasm,data.data);return}
 const run=await engine;
 self.postMessage(run(new Uint8Array(data.png)))
 }catch(e){self.postMessage({error:'OCR failed. Try a clearer scan or use original page images. '+e.message})}
}
'''
fonts={f:b(assets/(f+'.ttf')) for f in 'ribd'}
pack=dict(fonts=fonts,faces=json.loads((assets/'widths.json').read_text()),reader=(src/'reader.html').read_text(),legal=legal,license='\n'.join(p.read_text() for p in [assets/'Lora-OFL.txt',assets/'DejaVu-license.txt']),sample=b(assets/'sample.pdf'),pdf=b(pdf/'legacy/build/pdf.min.mjs'),worker=b(pdf/'legacy/build/pdf.worker.min.mjs'),ocr=base(worker.encode()),wasm=b(tess/'tesseract-core-lstm.wasm'),eng=b(eng),binary={x.name:b(x) for d in ['cmaps','standard_fonts','wasm'] for x in sorted((pdf/d).glob('*')) if x.is_file() and not x.name.startswith('LICENSE')})
css=''.join('@font-face{font-family:Book;font-weight:'+('700' if f=='b' else '400')+';font-style:'+('italic' if f=='i' else 'normal')+';src:url(data:font/ttf;base64,'+fonts[f]+')}\n' for f in 'rib')+(src/'style.css').read_text()
html=(src/'app.template').read_text().replace('@@CSS@@',css).replace('@@ART@@',(src/'art.svg').read_text()).replace('@@CODE@@','\n'.join((src/f).read_text() for f in ['core.js','exports.js','pdf.js','studio.js'])).replace('@@PACK@@',json.dumps(pack,separators=(',',':')).replace('<','\\u003c'))
(out/'index.html').write_text(html)
print('Built',out/'index.html',round(len(html)/1024**2,1),'MiB')
