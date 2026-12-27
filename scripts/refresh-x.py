"""Collect public post metrics only. Preserve each observation for 24h deltas."""
from datetime import datetime,timezone
from pathlib import Path
import json, re, subprocess, time, sys
root=Path(__file__).resolve().parents[1]/'tracking'
now=lambda:datetime.now(timezone.utc)
day=now().strftime('%Y-%m-%d')
targets=json.loads((root/'worlds.json').read_text())
seed=json.loads((root/'baseline.json').read_text())
inbox=root/'inbox'
inbox.mkdir(exist_ok=True)
expected={w['world_id']:w['post_url'] for w in targets}
seen=set()
for file in inbox.glob('*.jsonl'):
    for line in file.read_text().splitlines():
        try:
            obs=json.loads(line)
            age=now()-datetime.fromisoformat(obs['observed_at'].replace('Z','+00:00'))
            if (0<=age.total_seconds()<22*3600 and type(obs['views']) is int and
                obs['views']>=0 and expected.get(obs['world_id'])==obs['post_url']):
                seen.add(obs['post_url'].split('/')[-1])
        except (KeyError,ValueError,TypeError):pass
if '--verified-only' in sys.argv:
    extra=json.loads((root/'verified-posts.json').read_text())
    targets=[w for w in targets if w['world_id'] in extra]
failed=[]
count=0
with (inbox/('public-'+day+'.jsonl')).open('a',buffering=1) as out:
    for w in sorted(targets,key=lambda w:w['post_url'].split('/')[-1] in seed):
        m=re.fullmatch(r'https://(?:www\.)?(?:twitter|x)\.com/(\w+)/status/(\d{14,21})',w['post_url'])
        if not m or m[2] in seen:continue
        user,pid=m.groups()
        time.sleep(0.65)
        try:
            reply=subprocess.run(['curl','-sS','--max-time','12','--max-filesize','2000000','-w','\n%{http_code}',f'https://api.fxtwitter.com/{user}/status/{pid}'],capture_output=True,check=True)
            body,status=reply.stdout.rsplit(b'\n',1)
            if status==b'429':sys.exit('Rate limited, stopping. Keep partial results and run the aggregation.')
            t=json.loads(body)['tweet']
            if str(t['id'])!=pid or type(t.get('views'))!=int or t['views']<0:raise ValueError()
            out.write(json.dumps(dict(world_id=w['world_id'],post_url=w['post_url'],observed_at=now().isoformat(timespec='seconds'),views=t['views'],provider='FxTwitter'))+'\n')
            seen.add(pid)
            count+=1
            if count%25==0:print(count,flush=True)
        except (KeyError,TypeError,ValueError,subprocess.CalledProcessError):
            failed.append(w['world_id'])
            if count==0 and len(failed)>=6:sys.exit('No public lookup succeeded')
print('New snapshots',count,'unavailable',failed)
