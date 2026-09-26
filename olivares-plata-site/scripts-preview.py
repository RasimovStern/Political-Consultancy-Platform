# Builds the Artifact preview. Unsplash is blocked in the preview sandbox, so each Unsplash URL
# is swapped for a crop of the hero background. The real build keeps the Unsplash links.
import re,io,base64
from PIL import Image,ImageEnhance
bg=Image.open("src/assets/hero-bg.jpg").convert("RGB"); W,H=bg.size
crops=[(0.02,0.25,0.42),(0.40,0.10,0.40),(0.62,0.40,0.36),(0.10,0.55,0.35),(0.30,0.02,0.45),(0.55,0.05,0.40)]
def crop(i):
    x,y,s=crops[i%len(crops)];side=int(H*s*1.6)
    im=bg.crop((int(W*x),int(H*y),int(W*x)+side,int(H*y)+side)).resize((640,640),Image.LANCZOS)
    im=ImageEnhance.Contrast(im).enhance(1.15)
    b=io.BytesIO();im.save(b,"JPEG",quality=78);return "data:image/jpeg;base64,"+base64.b64encode(b.getvalue()).decode()
s=open("dist-preview/index.html",encoding="utf-8").read().replace("\ufffd","\\uFFFD")  # minifier folds escapes into a literal U+FFFD; the publisher rejects it
ids=list(dict.fromkeys(re.findall(r"https://images\.unsplash\.com/(photo-[\w-]+)",s)))
for i,k in enumerate(ids):
    s,n=re.subn(r"https://images\.unsplash\.com/"+k+r"\?[^'\"`\s)]*",crop(i),s);print(k,n)
# Assemble from parts instead of slicing <head>/<body>: bundled libraries (SheetJS) contain
# literal "</head>" / "</body>" strings inside the inline script.
i0=s.index('<script type="module"'); i1=s.index('</script>',i0)+len('</script>')
script=s[i0:i1]; rest=s[:i0]+s[i1:]
title=re.search(r"<title>.*?</title>",rest,re.S).group(0)
links="".join(re.findall(r"<link[^>]*>",rest))
styles="".join(re.findall(r"<style[^>]*>.*?</style>",rest,re.S))
head=title+links+styles
body='<div id="root"></div>'+script
open("/tmp/claude-0/-home-claude/36b83a2b-e2f8-50b5-8d1b-f18fa795eb77/scratchpad/olivares-plata.html","w").write(head+body)
print(len(head+body))
