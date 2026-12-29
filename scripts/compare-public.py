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

import concurrent.futures,threading
cancel=threading.Event()
gate=threading.Lock()
def parse(z):
    i,(label,links)=z
    path=links[0]
    if not re.fullmatch('/worldsims/sim/[a-zA-Z0-9._-]+',path):return
    for attempt in range(2):
        if cancel.is_set():return
        try:
            with gate:time.sleep(max(.50,rp.crawl_delay('*') or 0))
            q=Listing();q.feed(fetch(path))
            ext=[(valid(h),' '.join(t)[:25]) for h,t in q.href if valid(h).startswith("https://") and "terrablocks.de" not in h and "geonames.org" not in h]
            print('GAME',json.dumps([i,path,' '.join(label)[:132],ext[:8]],ensure_ascii=True),flush=True)
            return
        except urllib.error.HTTPError as e:
            if e.code in (403,429):cancel.set();return
        except Exception:pass
        time.sleep(3)
    print('MISS',i)
with concurrent.futures.ThreadPoolExecutor(2) as pool:list(pool.map(parse,enumerate(p.rows)))
