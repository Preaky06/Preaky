"""Génère les appels d'exemple (Supertonic 3, hors ligne) et le début réel de chaque mot.
   python3 voix.py resto   ->  build/resto.mp3 + build/resto.json
   Le signe | dans conversations.json sépare les phrases générées une par une."""
import hashlib,json,os,re,subprocess,sys,wave,difflib,unicodedata
import numpy as np, sherpa_onnx as s
ICI=os.path.dirname(os.path.abspath(__file__)); M=os.path.expanduser("~/tts_models"); SR=44100
D=M+"/sherpa-onnx-supertonic-3-tts-int8-2026-05-11"; W=M+"/sherpa-onnx-whisper-small"
nom=sys.argv[1]; os.makedirs(ICI+"/build",exist_ok=True); PRISES=int(os.environ.get("PRISES","5"))
VOIX={"Alma":2,"Hugo":8,"resto":0,"horaires":6,"rdv":4,"humain":5,"Nadia":3}
tts=s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(
  duration_predictor=D+"/duration_predictor.int8.onnx",text_encoder=D+"/text_encoder.int8.onnx",vector_estimator=D+"/vector_estimator.int8.onnx",
  vocoder=D+"/vocoder.int8.onnx",tts_json=D+"/tts.json",unicode_indexer=D+"/unicode_indexer.bin",voice_style=D+"/voice.bin"),num_threads=1)))
asr=s.OfflineRecognizer.from_whisper(encoder=W+"/small-encoder.int8.onnx",decoder=W+"/small-decoder.int8.onnx",tokens=W+"/small-tokens.txt",language="fr",task="transcribe",num_threads=1)
N={"19":"dix-neuf","20":"vingt","21":"vingt et une","30":"trente","10":"dix","18":"dix-huit","14":"quatorze","11":"onze","16":"seize","42":"quarante-deux","4":"quatre","€":"euros"}
def norm(t):
    t=re.sub(r"(\d+) ?h ?(\d*)",r"\1 heures \2",t.lower()); t=re.sub(r"\d+|€",lambda m:" "+N.get(m[0],m[0])+" ",t)
    return re.sub(r"[^a-zà-ÿœ]+"," ",t).split()
def entendre(x):
    y=np.interp(np.arange(0,len(x),SR/16000),np.arange(len(x)),x).astype(np.float32); z=np.zeros(9600,np.float32)
    st=asr.create_stream(); st.accept_waveform(16000,np.concatenate([z,y,z])); asr.decode_stream(st); return st.result.text
def rogner(x):
    n=441; e=np.array([np.sqrt(np.mean(x[i:i+n]**2)) for i in range(0,len(x)-n,n)]); k=np.where(e>.008)[0]
    return x[max(0,k[0]-3)*n:(k[-1]+6)*n]
def hauteur(x):
    f=[]
    for i in range(0,len(x)-1764,1764):
        b=x[i:i+1764]-x[i:i+1764].mean()
        if np.sqrt(np.mean(b**2))<.02: continue
        c=np.correlate(b,b,"full")[1763:]; a=c[110:600]; k=int(a.argmax())
        if a[k]>.45*c[0]: f.append(SR/(110+k))
    return float(np.std(f)) if len(f)>4 else 0
def dire(t,sid):
    t=t.replace("42 euros","quarante-deux euros")   # mieux prononcé en toutes lettres
    c=f"{ICI}/build/{sid}-{hashlib.md5(t.encode()).hexdigest()}.npy"   # une phrase déjà faite n'est pas refaite
    if os.path.exists(c): return np.load(c)
    best=None
    for _ in range(PRISES):
        g=s.GenerationConfig(); g.sid=sid; g.num_steps=24; g.speed=1.04; g.extra["lang"]="fr"
        x=rogner(np.array(tts.generate(t,g).samples,np.float32)); x=x/np.sqrt(np.mean(x[np.abs(x)>.01]**2))*.11
        ent=entendre(x); r=difflib.SequenceMatcher(None,norm(t),norm(ent)).ratio(); sc=r+.0015*min(60,hauteur(x))
        if best is None or sc>best[0]: best=(sc,r,ent,x)
    print(f"{best[1]:.2f} | {t} | {best[2]}",flush=True); np.save(c,best[3]); return best[3]
def mots(t,x,t0):
    """Début de chaque mot : temps voisé réparti selon la longueur des mots, silences sautés."""
    n=441; e=np.array([np.sqrt(np.mean(x[i:i+n]**2)) for i in range(0,len(x)-n,n)]); v=np.cumsum(e>.012); v=v/v[-1]
    ws=t.split(" "); p=np.array([max(1.6,len(re.sub(r"\W","",w))*.9+(2.5 if w.isdigit() else .8)) if re.search(r"\w",w) else .01 for w in ws]); c=(np.cumsum(p)-p)/p.sum()
    return [round(t0+int(np.searchsorted(v,f+1e-9))*.01,2) for f in c]
def tel(x):
    """Voix entendue au bout du fil : bande étroite, comme dans un combiné."""
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=1/(1+(250/np.maximum(f,1))**4)*1/(1+(f/3700)**8); return np.fft.irfft(X,len(x))*1.12
conv=json.load(open(ICI+"/conversations.json"))[nom]; piste=np.zeros(SR*120,np.float32); t=.15; out=[]
for i,(qui,texte) in enumerate(conv["lines"]):
    sid=VOIX[conv["agent"]] if qui=="agent" else VOIX["Nadia"] if qui=="humain" else VOIX[nom]
    if qui=="humain" and conv["lines"][i-2][0]!="humain":   # mise en relation : deux tonalités
        for k in (.5,1.9):
            u=np.arange(int(.8*SR))/SR; b=.035*np.sin(2*np.pi*440*u)*np.minimum(1,np.minimum(u,.8-u)/.03); a=int((t+k)*SR); piste[a:a+len(b)]+=b
        transfert=round(t+.3,2); t+=3.1
    l={"who":qui,"start":round(t,2),"text":texte.replace(" | "," "),"words":[]}
    for j,ph in enumerate(texte.split(" | ")):
        x=dire(ph,sid); l["words"]+=mots(ph,x,t); y=x if qui=="agent" else tel(x).astype(np.float32)
        a=int(t*SR); piste[a:a+len(y)]+=y; t+=len(y)/SR+(.16 if ph[-1]==":" else .1 if ph[-1]=="," else .24)
    l["end"]=round(t-.24,2); out.append(l); t+=.18 if qui=="agent" else .3
x=np.clip(piste[:int((t+.2)*SR)],-1,1); os.makedirs(ICI+"/build",exist_ok=True); w=f"{ICI}/build/{nom}.wav"
with wave.open(w,"wb") as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((x*32767).astype(np.int16).tobytes())
subprocess.run(["ffmpeg","-loglevel","error","-y","-i",w,"-af","highpass=f=70,acompressor=threshold=-20dB:ratio=2:attack=8:release=120,loudnorm=I=-16:TP=-1.5:LRA=8,alimiter=limit=0.8:level=false","-ar","44100","-ac","1","-b:a","80k",w[:-3]+"mp3"],check=True)
json.dump({"duration":round(len(x)/SR,2),"lines":out,**({"transfert":transfert} if nom=="humain" else {})},open(f"{ICI}/build/{nom}.json","w"),ensure_ascii=False)
print("FINI",nom,round(len(x)/SR,1))
