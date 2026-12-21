from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import simpleSplit
from pathlib import Path
from subprocess import run
import sys
base=Path(sys.argv[1]);base.mkdir(exist_ok=True,parents=True)
src=base/'book.pdf'
c=Canvas(str(src),pagesize=(480,660));c.setTitle('Lanterns at the Shore');c.setAuthor('M. Rowan')
for i,(title,paras) in enumerate([('The last boat',['Nina counted the lights on the water. Three, four, five. The sixth would be the boat with the striped sail.','“Is that the one?” Eli asked.','She handed him the little brass telescope. The tide was coming in, and the long black curve of the jetty had almost disappeared.']),('A small parcel',['Inside the brown paper she found a key, two smooth stones, and a map of the harbour.','The map was dated April 8. Tomorrow. She put it in her pocket.']),('An open door',['The old keeper had left a note in the kitchen.','I will be home before the tide turns. Put the kettle on.'])],1):
 c.bookmarkPage(str(i));c.addOutlineEntry('Chapter '+str(i),str(i));c.setFont('Times-Bold',22);c.drawString(45,587,'Chapter '+str(i));c.setFont('Times-Italic',18);c.drawString(45,555,title)
 y=506
 for para in paras:
  f='Times-Italic' if i==3 and 'tide' in para else 'Times-Roman';c.setFont(f,15)
  for l in simpleSplit(para,f,15,390):
   c.drawString(45,y,l);y-=20
  y-=14
 c.showPage()
c.save()
run(['pdftoppm','-f','1','-l','1','-scale-to','1900','-singlefile','-png',str(src),str(base/'scan')],check=True)
c=Canvas(str(base/'mixed.pdf'),pagesize=(480,660));c.drawImage(str(base/'scan.png'),0,0,480,660);c.showPage();c.setFont('Times-Roman',18);c.drawString(45,540,'Every lantern was lit.');c.showPage();c.save()
