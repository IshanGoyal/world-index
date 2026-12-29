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

import time,urllib.robotparser
rp=urllib.robotparser.RobotFileParser()
try:
    rob=opener.open('https://terrablocks.de/robots.txt',timeout=10).read(100000).decode()
    rp.parse(rob.splitlines())
except urllib.error.HTTPError as e:
    if e.code!=404:raise
    rp.parse([])
def fetch(link):
    url=urllib.parse.urljoin(base,link)
    assert url.startswith('https://terrablocks.de/worldsims/') and rp.can_fetch('*',url)
    return opener.open(url,timeout=18).read(12000000).decode()
app=fetch('/worldsims/app.js')
print('APP',len(app), re.findall(r'.{0,36}(?:fetch\(|\.json\b|\.csv\b).{0,86}',app)[:12])
def extract(data,i):
    q=Listing();q.feed(data)
    ext=[(valid(h),' '.join(t)[:25]) for h,t in q.href if valid(h).startswith("https://") and "terrablocks.de" not in h]
    print('LINKS',json.dumps([i,ext[:9]],ensure_ascii=True))
for i in [0,1,45]:
    page=fetch(p.rows[i][1][0]);extract(page,i);time.sleep(1)
for path in set(re.findall(r"""['"\x60]((?:\.\/|/worldsims/)?[\w./-]+\.json)(?:[?'"_\x60])""",app)):
    if '..' in path:continue
    try:
        d=json.loads(fetch(path));l=d
        if isinstance(l,dict):
            print('KEYS',path,list(l)[:9])
            l=next((a for a in l.values() if isinstance(a,list) and len(a)>=600),list(l.values()))
        print('SOURCE',path,len(l),list(l[0])[:30] if isinstance(l[0],dict) else type(l[0]))
        if len(l)>=600:
            for i,o in enumerate(l):
                if isinstance(o,dict):
                    rec={k:v for k,v in o.items() if isinstance(v,str) and (valid(v) or k in ['slug','name','title','creator','author','id','category','city','country','platform','status','twitter']) and len(v)<350}
                    print('ROW',json.dumps([i,rec],ensure_ascii=True))
    except Exception as e:print('SKIP',path,type(e))
