from pathlib import Path
p=Path('src')
(p/'edition.cjs').write_text('\n'.join((p/x).read_text() for x in ('core.js','exports.js','pdf.js') if (p/x).exists())+'\nmodule.exports={extract,scan,issues,openPdf,curate,corrections,tesseract,textOf,words'+(',makePDF,makeEPUB,makeHTML,archive' if (p/'pdf.js').exists() else '')+'};\n')
