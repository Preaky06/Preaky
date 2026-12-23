"""Assemble la page : python3 construire.py  ->  index.html (un seul fichier, polices et appels compris)."""
import base64,json,os,re
I=os.path.dirname(os.path.abspath(__file__)); L=lambda p:open(f"{I}/{p}",encoding="utf8").read()
b=lambda p:base64.b64encode(open(f"{I}/{p}","rb").read()).decode()
polices="".join(f'@font-face{{font-family:"{n}";font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{b("fonts/"+f+".woff2")}) format("woff2")}}\n'
  for n,f,w in (("Yellowtail","yellowtail","400"),("Bricolage Grotesque","bricolage-grotesque","600 800"),("Public Sans","public-sans","400 700"),("IBM Plex Mono","ibm-plex-mono","400")))
appels={k:{"src":"data:audio/mpeg;base64,"+b(f"audio/{k}.mp3"),**json.loads(L(f"audio/{k}.json"))} for k in ("resto","horaires","rdv","humain")}
# à l'écran, les heures s'écrivent 19 h 30 ; un mot affiché = un départ mesuré
for a in appels.values():
    for l in a["lines"]:
        m,w=l["text"].split(" "),l["words"]; assert len(m)==len(w),l["text"]
        o=[]
        i=0
        while i<len(m):
            if i+1<len(m) and m[i].isdigit() and m[i+1].startswith("heure"):
                p=re.sub(r"heures?","h",m[i+1]); t=m[i]+"\u00a0"+p; j=i+2
                if j<len(m) and re.match(r"\d\d\b",m[j]): t+="\u00a0"+m[j]; j+=1
                o.append((t,w[i])); i=j
            elif not re.search(r"\w",m[i]) and o: o[-1]=(o[-1][0]+"\u00a0"+m[i],o[-1][1]); i+=1   # « ? » reste collé à son mot
            else: o.append((m[i].replace("euros","€"),w[i])); i+=1
        l["text"]=" ".join(x for x,_ in o); l["words"]=[x for _,x in o]
typo=lambda t:re.sub(r" ([:?!»])","\u00a0\\1",t).replace("« ","«\u00a0")   # espaces insécables devant : ? ! »
icone="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><defs><linearGradient id='d' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%236d8bff'/><stop offset='1' stop-color='%237c5cff'/></linearGradient></defs><rect width='64' height='64' rx='15' fill='%23070810'/><path d='M10 47 C19 22 28 12 35 16 C42 20 36 39 28 50 M16 37 C24 33 34 33 44 39' fill='none' stroke='%23ffffff' stroke-width='5.5' stroke-linecap='round'/><circle cx='52' cy='46' r='5.2' fill='url(%23d)'/></svg>"
js=L("src/appels.js"); assert js.count("var appels=__APPELS__;")==1
js=js.replace("var appels=__APPELS__;","var appels="+json.dumps(appels,ensure_ascii=False)+";")
h=f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light">
<link rel="icon" href="{icone}">
<title>Alma, l'agent IA qui répond à vos appels</title>
<meta name="description" content="Alma décroche au nom de votre établissement : horaires, réservations, rendez-vous et questions simples. Dès qu'il faut un humain, elle passe l'appel à votre équipe avec le résumé. Au mois, sans engagement.">
<style>
{polices}{L("src/style.css")}</style>
</head>
<body>
{typo(L("src/page.html"))}
{typo(L("src/espace.html"))}
<script>
{js}</script>
<script>
{L("src/moteur.js")}</script>
<script>
{L("src/espace.js")}</script>
</body>
</html>
'''
open(f"{I}/index.html","w",encoding="utf8").write(h); print("index.html",round(len(h)/1e6,2),"Mo")
