from html.parser import HTMLParser
import json, re, urllib.request, urllib.parse, html
class BlockRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None
opener=urllib.request.build_opener(BlockRedirects())
base='https://terrablocks.de/worldsims/filter'
body=opener.open(base,timeout=24).read(15000000).decode('utf-8')
class Listing(HTMLParser):
    def __init__(self):
        super().__init__(); self.rows=[];self.current=None;self.a=None;self.href=[];self.scripts=[];self.s=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='li':
            self.current=[[],[]]; self.rows.append(self.current)
        if tag=='a':
            self.a=[a.get('href',''),[]];self.href.append(self.a)
        if tag=='script':
            self.s=True;self.scripts.append([a.get("src",""),""])
        if self.current:
            self.current[1].extend(v for k,v in attrs if v and (k=='href' or v.startswith('https://')))
    def handle_data(self,t):
        if self.s:self.scripts[-1][1]+=t
        elif self.current is not None:self.current[0].append(t.strip())
        if self.a:self.a[1].append(t.strip())
    def handle_endtag(self,t):
        if t=='li':self.current=None
        if t=='a':self.a=None
        if t=='script':self.s=False
p=Listing();p.feed(body)
def valid(url):
    if len(url)>350 or not url.startswith(('https://','/worldsims/')) or re.search(r'[?#&](?:token|auth|key|secret|signature|user|email)=',url,re.I):return ''
    return url
print('INFO',len(body),len(p.rows),len(p.href),[(valid(h),len(code))for h,code in p.scripts][:22])
for i,(label,links) in enumerate(p.rows):
    print('SIM',json.dumps([i,' '.join(label).split(' – ')[0][:145],list(filter(None,map(valid,links)))[:10]]))
print('EXAMPLE',json.dumps([[valid(h),' '.join(t)[:65]]for h,t in p.href[:10]]))
for k,(_,code) in enumerate(p.scripts):
    code=html.unescape(code).replace('\\/','/')
    if not code or not ('Bike Around NYC' in code or 'Open City New York' in code):continue
    for m in re.finditer('Bike Around NYC',code):
        print('EXAMPLE',json.dumps(code[max(0,m.start()-190):m.end()+220]))
    for m in re.finditer(r'https://[a-zA-Z0-9.-]+(?::443)?(?:/[^\s"<>\\\x27\x60]*)?',code):
        u=valid(m.group())
        if not u:continue
        print('PUBLIC',json.dumps([k,m.start(),u]))
