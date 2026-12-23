import json, os, glob, sys

BASE = os.path.dirname(os.path.abspath(__file__))
SPLIT = os.path.join(BASE, 'busan-new-split')
os.makedirs(SPLIT, exist_ok=True)
PERSONAS = ['story','kids','architecture','travelogue']
LANG_MIN = {'en':650,'fr':650,'ja':260,'zh':180}
EXPECTED = {
 'busan-haeundae-dalmaji':8,'busan-songjeong-blueline':7,
 'busan-gijang-yonggungsa':7,'busan-huinnyeoul':7}

def q(v):
    if v is None: return 'null'
    if isinstance(v,(int,float)): return repr(v)
    return "'" + str(v).replace("'","''") + "'"
def j(v):
    return q(json.dumps(v, ensure_ascii=False)) + '::jsonb'
def textarr(v):
    # heritage_spots.aliases is text[], NOT jsonb (Osaka lesson 2026-12-22)
    return 'array[' + ','.join(q(x) for x in v) + ']::text[]'

files = sorted(glob.glob(os.path.join(BASE,'busan-*.json')))
assert len(files)==4, files
all_sql = []
total_spots = 0
for f in files:
    d = json.load(open(f,encoding='utf-8'))
    c, intro, spots = d['course'], d['intro'], d['spots']
    errs=[]
    if len(spots)!=EXPECTED[c['id']]: errs.append(f"spots {len(spots)}!={EXPECTED[c['id']]}")
    if [s['order_num'] for s in spots]!=list(range(1,len(spots)+1)): errs.append('order_num')
    if len({s['id'] for s in spots})!=len(spots): errs.append('dup spot id')
    for label, scripts, trans in [('intro',intro['scripts'],intro['translations'])]+[(s['id'],s['scripts'],s['translations']) for s in spots]:
        for p in PERSONAS:
            n=len(scripts[p]['body'])
            if not 400<=n<=600: errs.append(f"{label} {p} ko {n}")
            for lang,mn in LANG_MIN.items():
                t=trans[lang]['scriptBodies'][p]
                if len(t)<mn: errs.append(f"{label} {p} {lang} {len(t)}<{mn}")
    for s in spots:
        for lang in LANG_MIN:
            if len(s['translations'][lang]['aliases'])!=len(s['aliases']):
                errs.append(f"{s['id']} {lang} aliases {len(s['translations'][lang]['aliases'])}!={len(s['aliases'])}")
            for fld in ['name','address','designation','era','summary','approachCue','imageCaption']:
                if not s['translations'][lang].get(fld): errs.append(f"{s['id']} {lang} {fld} empty")
        if len(s['checklist'])!=3: errs.append(f"{s['id']} checklist {len(s['checklist'])}")
        if len(s['faqs'])!=2: errs.append(f"{s['id']} faqs {len(s['faqs'])}")
        if not s['image_url'].startswith('https://upload.wikimedia.org/'): errs.append(f"{s['id']} image {s['image_url']}")
    if errs:
        print(c['id'],'ERRORS',errs[:30],'total',len(errs)); sys.exit(1)
    total_spots += len(spots)
    lines=[f"-- {c['id']}", f"-- ===== {c['id']} {c['title']} =====",
           "alter table public.courses add column if not exists walking_minutes integer;",
           "alter table public.courses add column if not exists total_minutes integer;"]
    lines.append(
      "insert into public.courses (id,title,subtitle,region,region_category,theme,difficulty,cover_image_url,total_walk_minutes,walking_minutes,total_minutes,reference_book,trailhead_name,address,trailhead_lat,trailhead_lng,intro_json,stamp_json,translations_json,is_published) values ("
      + ",".join([q(c['id']),q(c['title']),q(c['subtitle']),q(c['region']),q(c['region_category']),q(c['theme']),q(c['difficulty']),q(c['cover_image_url']),q(c['total_walk_minutes']),q(c['walking_minutes']),q(c['total_minutes']),q(c.get('reference_book','')),q(c['trailhead_name']),q(c['address']),q(c['trailhead_lat']),q(c['trailhead_lng']),j(intro),j(c['stamp']),j(c['translations']),'true'])
      + ") on conflict (id) do update set title=excluded.title,subtitle=excluded.subtitle,region=excluded.region,region_category=excluded.region_category,theme=excluded.theme,difficulty=excluded.difficulty,cover_image_url=excluded.cover_image_url,total_walk_minutes=excluded.total_walk_minutes,walking_minutes=excluded.walking_minutes,total_minutes=excluded.total_minutes,reference_book=excluded.reference_book,trailhead_name=excluded.trailhead_name,address=excluded.address,trailhead_lat=excluded.trailhead_lat,trailhead_lng=excluded.trailhead_lng,intro_json=excluded.intro_json,stamp_json=excluded.stamp_json,translations_json=excluded.translations_json,is_published=excluded.is_published;")
    for i,s in enumerate(spots):
        nxt = spots[i+1]['id'] if i+1<len(spots) else None
        lines.append(
          "insert into public.heritage_spots (id,course_id,order_num,name,address,hanja,designation,era,lat,lng,trigger_radius_meters,walk_minutes_from_prev,summary,approach_cue,image_url,image_caption,aliases,scripts_json,walking_interlude_json,checklist_json,faqs_json,audio_urls_json,translations_json,next_id) values ("
          + ",".join([q(s['id']),q(c['id']),q(s['order_num']),q(s['name']),q(s['address']),q(s.get('hanja','')),q(s['designation']),q(s['era']),q(s['lat']),q(s['lng']),q(s['trigger_radius_meters']),q(s['walk_minutes_from_prev']),q(s['summary']),q(s['approach_cue']),q(s['image_url']),q(s['image_caption']),textarr(s['aliases']),j(s['scripts']),j({}),j(s['checklist']),j(s['faqs']),j({}),j(s['translations']),q(nxt)])
          + ") on conflict (id) do update set course_id=excluded.course_id,order_num=excluded.order_num,name=excluded.name,address=excluded.address,designation=excluded.designation,era=excluded.era,lat=excluded.lat,lng=excluded.lng,trigger_radius_meters=excluded.trigger_radius_meters,walk_minutes_from_prev=excluded.walk_minutes_from_prev,summary=excluded.summary,approach_cue=excluded.approach_cue,image_url=excluded.image_url,image_caption=excluded.image_caption,aliases=excluded.aliases,scripts_json=excluded.scripts_json,checklist_json=excluded.checklist_json,faqs_json=excluded.faqs_json,translations_json=excluded.translations_json,next_id=excluded.next_id;")
    lines.append(
      "select (select count(*) from public.courses where id="+q(c['id'])+") as course_cnt,"
      "(select count(*) from public.heritage_spots where course_id="+q(c['id'])+") as spots_cnt,"
      "(select count(*) from public.heritage_spots where course_id="+q(c['id'])+" and next_id is not null) as next_links;")
    sql="\n".join(lines)+"\n"
    out=os.path.join(SPLIT,c['id']+'.sql')
    open(out,'w',encoding='utf-8').write(sql)
    all_sql.append(sql)
    print(c['id'], len(spots),'spots walk',c['walking_minutes'],'total',c['total_minutes'], os.path.getsize(out),'bytes OK')
open(os.path.join(os.path.dirname(BASE),'create-busan-new-4.sql'),'w',encoding='utf-8').write("\n".join(all_sql))
print('total courses 4 spots',total_spots)
