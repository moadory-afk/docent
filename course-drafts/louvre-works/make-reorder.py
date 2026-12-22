import json

# new order -> old spot number
order = [12,13,14,3,10,11,28,26,1,9,6,7,16,17,25,15,8,24,30,2,5,27,22,23,20,21,18,19,4,29]
assert sorted(order)==list(range(1,31))

# old number -> location per language
loc = {
12: ("드농관 0층 이탈리아 조각 전시실, 반항하는 노예와 함께", "the Denon wing, ground floor Italian sculpture galleries, together with the Rebellious Slave", "ドゥノン翼0階イタリア彫刻展示室、反抗する奴隷と並んで", "德农翼0层意大利雕塑展厅，与《反抗的奴隶》并列", "l'aile Denon, rez-de-chaussée, salles de sculpture italienne, avec l'Esclave rebelle"),
13: ("드농관 0층 이탈리아 조각 전시실, 죽어가는 노예와 함께", "the Denon wing, ground floor Italian sculpture galleries, together with the Dying Slave", "ドゥノン翼0階イタリア彫刻展示室、瀕死の奴隷と並んで", "德农翼0层意大利雕塑展厅，与《垂死的奴隶》并列", "l'aile Denon, rez-de-chaussée, salles de sculpture italienne, avec l'Esclave mourant"),
14: ("드농관 0층 이탈리아 조각 전시실", "the Denon wing, ground floor Italian sculpture galleries", "ドゥノン翼0階イタリア彫刻展示室", "德农翼0层意大利雕塑展厅", "l'aile Denon, rez-de-chaussée, salles de sculpture italienne"),
3: ("드농관 1층 다루 계단 위 703호", "the Denon wing, first floor, at the top of the Daru staircase, room 703", "ドゥノン翼1階、ダリュ階段の上、703号室", "德农翼1层达鲁楼梯顶端，703展厅", "l'aile Denon, premier étage, en haut de l'escalier Daru, salle 703"),
10: ("드농관 1층 그랑드 갤러리 710호 쪽 이탈리아 회화 전시실", "the Denon wing, first floor, Grande Galerie Italian paintings near room 710", "ドゥノン翼1階グランド・ギャラリー710号室付近のイタリア絵画展示室", "德农翼1层大画廊710展厅附近的意大利绘画展厅", "l'aile Denon, premier étage, Grande Galerie, peintures italiennes vers la salle 710"),
11: ("드농관 1층 그랑드 갤러리 710호 쪽 이탈리아 회화 전시실", "the Denon wing, first floor, Grande Galerie Italian paintings near room 710", "ドゥノン翼1階グランド・ギャラリー710号室付近のイタリア絵画展示室", "德农翼1层大画廊710展厅附近的意大利绘画展厅", "l'aile Denon, premier étage, Grande Galerie, peintures italiennes vers la salle 710"),
28: ("드농관 1층 그랑드 갤러리 710~711호 쪽 이탈리아 회화 전시실", "the Denon wing, first floor, Grande Galerie Italian paintings around rooms 710-711", "ドゥノン翼1階グランド・ギャラリー710〜711号室付近のイタリア絵画展示室", "德农翼1层大画廊710至711展厅附近的意大利绘画展厅", "l'aile Denon, premier étage, Grande Galerie, peintures italiennes vers les salles 710-711"),
26: ("드농관 1층 그랑드 갤러리 710~712호 쪽 이탈리아 회화 전시실", "the Denon wing, first floor, Grande Galerie Italian paintings around rooms 710-712", "ドゥノン翼1階グランド・ギャラリー710〜712号室付近のイタリア絵画展示室", "德农翼1层大画廊710至712展厅附近的意大利绘画展厅", "l'aile Denon, premier étage, Grande Galerie, peintures italiennes vers les salles 710-712"),
1: ("드농관 1층 711호", "the Denon wing, first floor, room 711", "ドゥノン翼1階711号室", "德农翼1层711展厅", "l'aile Denon, premier étage, salle 711"),
9: ("드농관 1층 711호, 모나리자 맞은편", "the Denon wing, first floor, room 711, opposite the Mona Lisa", "ドゥノン翼1階711号室、モナ・リザの向かい", "德农翼1层711展厅，《蒙娜丽莎》对面", "l'aile Denon, premier étage, salle 711, face à la Joconde"),
6: ("드농관 1층 700호 프랑스 대형 회화 전시실", "the Denon wing, first floor, room 700, large-format French paintings", "ドゥノン翼1階700号室フランス大作絵画展示室", "德农翼1层700展厅法国大型绘画展厅", "l'aile Denon, premier étage, salle 700, grands formats français"),
7: ("드농관 1층 700호 프랑스 대형 회화 전시실", "the Denon wing, first floor, room 700, large-format French paintings", "ドゥノン翼1階700号室フランス大作絵画展示室", "德农翼1层700展厅法国大型绘画展厅", "l'aile Denon, premier étage, salle 700, grands formats français"),
16: ("드농관 1층 700호 프랑스 대형 회화 전시실", "the Denon wing, first floor, room 700, large-format French paintings", "ドゥノン翼1階700号室フランス大作絵画展示室", "德农翼1层700展厅法国大型绘画展厅", "l'aile Denon, premier étage, salle 700, grands formats français"),
17: ("드농관 1층 700호 쪽 프랑스 대형 회화 전시실", "the Denon wing, first floor, large-format French paintings around room 700", "ドゥノン翼1階700号室付近のフランス大作絵画展示室", "德农翼1层700展厅附近的法国大型绘画展厅", "l'aile Denon, premier étage, grands formats français vers la salle 700"),
25: ("드농관 1층 700호 쪽 프랑스 대형 회화 전시실", "the Denon wing, first floor, large-format French paintings around room 700", "ドゥノン翼1階700号室付近のフランス大作絵画展示室", "德农翼1层700展厅附近的法国大型绘画展厅", "l'aile Denon, premier étage, grands formats français vers la salle 700"),
15: ("드농관 1층 702호 프랑스 대형 회화 전시실", "the Denon wing, first floor, room 702, large-format French paintings", "ドゥノン翼1階702号室フランス大作絵画展示室", "德农翼1层702展厅法国大型绘画展厅", "l'aile Denon, premier étage, salle 702, grands formats français"),
8: ("드농관 1층 702호 프랑스 대형 회화 전시실", "the Denon wing, first floor, room 702, large-format French paintings", "ドゥノン翼1階702号室フランス大作絵画展示室", "德农翼1层702展厅法国大型绘画展厅", "l'aile Denon, premier étage, salle 702, grands formats français"),
24: ("드농관 1층 702호 프랑스 대형 회화 전시실", "the Denon wing, first floor, room 702, large-format French paintings", "ドゥノン翼1階702号室フランス大作絵画展示室", "德农翼1层702展厅法国大型绘画展厅", "l'aile Denon, premier étage, salle 702, grands formats français"),
30: ("쉴리관 -1층 338호 이집트 구역 입구 쪽", "the Sully wing, basement level, room 338, near the entrance to the Egyptian antiquities", "シュリー翼地下1階338号室、エジプト展示区画入口付近", "叙利翼地下一层338展厅，埃及展区入口附近", "l'aile Sully, sous-sol, salle 338, près de l'entrée des antiquités égyptiennes"),
2: ("쉴리관 0층 345호 안팎 그리스 조각 전시실", "the Sully wing, ground floor, Greek sculpture around room 345", "シュリー翼0階345号室付近のギリシャ彫刻展示室", "叙利翼0层345展厅附近的希腊雕塑展厅", "l'aile Sully, rez-de-chaussée, sculpture grecque vers la salle 345"),
5: ("쉴리관 1층 635호 이집트 전시실", "the Sully wing, first floor, room 635, Egyptian antiquities", "シュリー翼1階635号室エジプト展示室", "叙利翼1层635展厅埃及展厅", "l'aile Sully, premier étage, salle 635, antiquités égyptiennes"),
27: ("쉴리관 2층 912호 쪽 프랑스 회화 전시실", "the Sully wing, second floor, French paintings around room 912", "シュリー翼2階912号室付近のフランス絵画展示室", "叙利翼2层912展厅附近的法国绘画展厅", "l'aile Sully, deuxième étage, peintures françaises vers la salle 912"),
22: ("쉴리관 2층 917호 쪽 프랑스 회화 전시실", "the Sully wing, second floor, French paintings around room 917", "シュリー翼2階917号室付近のフランス絵画展示室", "叙利翼2层917展厅附近的法国绘画展厅", "l'aile Sully, deuxième étage, peintures françaises vers la salle 917"),
23: ("쉴리관 2층 프랑스 회화 전시실", "the Sully wing, second floor, French paintings", "シュリー翼2階フランス絵画展示室", "叙利翼2层法国绘画展厅", "l'aile Sully, deuxième étage, peintures françaises"),
20: ("리슐리외관 2층 801호 메디치 갤러리", "the Richelieu wing, second floor, room 801, the Medici Gallery", "リシュリュー翼2階801号室メディチ・ギャラリー", "黎塞留翼2层801展厅美第奇画廊", "l'aile Richelieu, deuxième étage, salle 801, galerie Médicis"),
21: ("리슐리외관 2층 825호 쪽 프랑스 회화 전시실", "the Richelieu wing, second floor, French paintings around room 825", "リシュリュー翼2階825号室付近のフランス絵画展示室", "黎塞留翼2层825展厅附近的法国绘画展厅", "l'aile Richelieu, deuxième étage, peintures françaises vers la salle 825"),
18: ("리슐리외관 2층 네덜란드 회화 전시실 쪽", "the Richelieu wing, second floor, Dutch paintings", "リシュリュー翼2階オランダ絵画展示室付近", "黎塞留翼2层荷兰绘画展厅附近", "l'aile Richelieu, deuxième étage, peintures néerlandaises"),
19: ("리슐리외관 2층 844호 쪽 네덜란드 회화 전시실", "the Richelieu wing, second floor, Dutch paintings around room 844", "リシュリュー翼2階844号室付近のオランダ絵画展示室", "黎塞留翼2层844展厅附近的荷兰绘画展厅", "l'aile Richelieu, deuxième étage, peintures néerlandaises vers la salle 844"),
4: ("리슐리외관 0층 227호 근동 고대 유물 전시실", "the Richelieu wing, ground floor, room 227, Near Eastern antiquities", "リシュリュー翼0階227号室古代オリエント展示室", "黎塞留翼0层227展厅古代近东展厅", "l'aile Richelieu, rez-de-chaussée, salle 227, antiquités orientales"),
29: ("리슐리외관 0층 229호 코르사바드 안뜰", "the Richelieu wing, ground floor, room 229, the Cour Khorsabad", "リシュリュー翼0階229号室コルサバードの中庭", "黎塞留翼0层229展厅霍尔萨巴德庭院", "l'aile Richelieu, rez-de-chaussée, salle 229, cour Khorsabad"),
}
assert set(loc)==set(range(1,31))

def cues(old):
    ko,en,ja,zh,fr = loc[old]
    return {
      'ko': f"{ko}에서 찾으세요. 전시 위치는 이동·휴실로 바뀔 수 있으니 방문 당일 루브르 공식 안내와 현장 표지로 확인해 주세요.",
      'en': f"Look for it in {en}. Display locations can change, so check the Louvre's official guidance and on-site signs on the day of your visit.",
      'ja': f"{ja}で探してください。展示位置は移動・休室で変わることがあるため、当日にルーヴル公式案内と現場表示を確認してください。",
      'zh': f"请在{zh}寻找。展览位置可能因移动或闭馆而改变，请在参观当日确认卢浮宫官方信息和现场标识。",
      'fr': f"Cherchez-la dans {fr}. L'emplacement peut changer, vérifiez donc les informations officielles du Louvre et la signalétique le jour de votre visite.",
    }

def q(s): return "'" + s.replace("'","''") + "'"

lines = ["-- 루브르 30작품 동선 재배열 (드농→쉴리→리슐리외) 2026-12-22",
         "-- order_num/next_id/approach_cue(+번역 approachCue)만 변경, 본문 유지",
         "-- 순서 유니크 제약 충돌 방지: 임시 번호로 먼저 이동 (재실행 시에도 1..30에서만 이동)",
         "update public.heritage_spots set order_num=order_num+1000 where course_id='paris-louvre-works' and order_num between 1 and 30;"]
for i, old in enumerate(order):
    new = i+1
    sid = f"paris-louvre-works-{old}"
    nxt = f"paris-louvre-works-{order[i+1]}" if i < 29 else None
    c = cues(old)
    nxt_sql = q(nxt) if nxt else "null"
    # translations_json jsonb_set chain; create_missing true
    expr = "coalesce(translations_json,'{}'::jsonb)"
    for lang in ('en','ja','zh','fr'):
        expr = f"jsonb_set({expr}, array[{q(lang)},'approachCue'], to_jsonb({q(c[lang])}::text), true)"
    lines.append(
      f"update public.heritage_spots set order_num={new}, next_id={nxt_sql}, approach_cue={q(c['ko'])}, translations_json={expr} "
      f"where id={q(sid)} and course_id='paris-louvre-works';")
lines.append("")
lines.append("-- 검증: 30행, order 1..30, next_links=29, 스핑크스 쉴리 확인")
lines.append("select order_num, id, name, next_id, left(approach_cue,40) as approach_head from public.heritage_spots where course_id='paris-louvre-works' order by order_num;")
lines.append("select count(*) as spots, count(next_id) as next_links, min(order_num) as min_order, max(order_num) as max_order from public.heritage_spots where course_id='paris-louvre-works';")

out = "/home/hatch/workspace/docent-work/course-drafts/louvre-works/reorder-louvre-route.sql"
open(out,'w').write("\n".join(lines)+"\n")
print(out, len("\n".join(lines)))
