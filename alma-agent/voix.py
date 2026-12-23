"""Enregistre les échanges avec les voix du premier site.
   python3 voix.py phrases <voix>   génère et choisit chaque phrase d'une voix (alma, hugo, karim, lea, 3, 4)
   python3 voix.py monter           assemble audio/<échange>.mp3 et audio/voix.json
   Synthèse Supertonic 3, puis convertir.py redonne le timbre des enregistrements de modeles/.
   Dans conversations.json, | sépare les phrases enregistrées une par une."""
import difflib,glob,hashlib,json,os,re,subprocess,sys,wave
import numpy as np
ICI=os.path.dirname(os.path.abspath(__file__)); B=ICI+"/build"; M=os.path.expanduser("~/tts_models"); SR=16000; os.makedirs(B,exist_ok=True)
CONV=json.load(open(ICI+"/conversations.json")); SOURCE={"alma":2,"hugo":8,"karim":5,"lea":4}; PRISES=5
def lire(p):
    with wave.open(p) as f: return np.frombuffer(f.readframes(f.getnframes()),np.int16).astype(np.float32)/32768
def ecrire(p,x):
    with wave.open(p,"wb") as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x,-1,1)*32767).astype(np.int16).tobytes())
def qui(c,r,agent): return str(c["tiers"]) if r=="tiers" else c["client"] if r=="client" else agent
def versions():
    for n,c in CONV.items():
        if c.get("deux"): yield n+"_alma",c,"alma"; yield n+"_hugo",c,"hugo"
        else: yield n,c,c["agent"].lower()
def phrases(v): return sorted({p for _,c,a in versions() for r,t in c["lines"] if qui(c,r,a)==v for p in t.split(" | ")})
cle=lambda v,p:f"{B}/{v}-{hashlib.md5(p.encode()).hexdigest()[:12]}"
def rms(x,n=160): return np.array([np.sqrt(np.mean(x[i:i+n]**2)) for i in range(0,len(x)-n,n)])
def rogner(x):
    k=np.where(rms(x)>.008)[0]; return x[max(0,k[0]-3)*160:(k[-1]+6)*160]
norm=lambda t:re.sub(r"[^a-zà-ÿœ0-9]+"," ",t.lower().replace("13h","treize heures").replace("14h","quatorze heures").replace("10h","dix heures").replace("9h","neuf heures").replace("8 ","huit ")).split()
def generer(v):
    import sherpa_onnx as s
    D=M+"/sherpa-onnx-supertonic-3-tts-int8-2026-05-11"; W=M+"/sherpa-onnx-whisper-small"
    tts=s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(
      duration_predictor=D+"/duration_predictor.int8.onnx",text_encoder=D+"/text_encoder.int8.onnx",vector_estimator=D+"/vector_estimator.int8.onnx",
      vocoder=D+"/vocoder.int8.onnx",tts_json=D+"/tts.json",unicode_indexer=D+"/unicode_indexer.bin",voice_style=D+"/voice.bin"),num_threads=1)))
    faire=[p for p in phrases(v) if not os.path.exists(cle(v,p)+".wav")]; paires=[]
    for p in faire:
        for k in range(PRISES):
            g=s.GenerationConfig(); g.sid=SOURCE.get(v) if v in SOURCE else int(v); g.num_steps=20; g.speed=1.03; g.extra["lang"]="fr"
            a=tts.generate(p,g); x=np.array(a.samples,np.float32); r=a.sample_rate
            X=np.fft.rfft(x); X[np.fft.rfftfreq(len(x),1/r)>7600]=0; x=np.fft.irfft(X,len(x)); x=np.interp(np.arange(0,len(x),r/SR),np.arange(len(x)),x)
            x=rogner(x/np.abs(x).max()*.8); e=f"{cle(v,p)}.{k}.src"; ecrire(e,x); paires.append((e,f"{cle(v,p)}.{k}.out"))
    if v in SOURCE and paires:
        subprocess.run(["ffmpeg","-loglevel","error","-y","-i",f"{ICI}/modeles/{v}.mp3","-ar","16000","-ac","1",f"{B}/{v}.ref.wav"],check=True)
        subprocess.run([os.path.expanduser("~/vc/env/bin/python"),ICI+"/convertir.py",f"{B}/{v}.ref.wav",*[f for p in paires for f in p]],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    asr=s.OfflineRecognizer.from_whisper(encoder=W+"/small-encoder.int8.onnx",decoder=W+"/small-decoder.int8.onnx",tokens=W+"/small-tokens.txt",language="fr",task="transcribe",num_threads=1)
    spk=s.SpeakerEmbeddingExtractor(s.SpeakerEmbeddingExtractorConfig(model=os.path.expanduser("~/vc/spk.onnx"),num_threads=1))
    def emb(x):
        t=spk.create_stream(); t.accept_waveform(SR,x); t.input_finished(); e=np.array(spk.compute(t)); return e/np.linalg.norm(e)
    R=emb(lire(f"{B}/{v}.ref.wav")) if v in SOURCE else None
    for p in faire:
        best=None
        for k in range(PRISES):
            x=lire(f"{cle(v,p)}.{k}."+("out" if v in SOURCE else "src")); x=x/np.sqrt(np.mean(x[np.abs(x)>.01]**2))*.11; x=rogner(x)
            z=np.zeros(4800,np.float32); t=asr.create_stream(); t.accept_waveform(SR,np.concatenate([z,x.astype(np.float32),z])); asr.decode_stream(t); ent=t.result.text
            r=difflib.SequenceMatcher(None,"".join(norm(p)),"".join(norm(ent))).ratio(); c=float(R@emb(x.astype(np.float32))) if R is not None else 0
            if best is None or r+.35*c>best[0]: best=(r+.35*c,r,c,ent,x)
            if r>.99 and k>=2 and best[1]>.99: break
        ecrire(cle(v,p)+".wav",best[4]); print(f"{best[1]:.2f} {best[2]:.2f} | {p} | {best[3]}",flush=True)
        for f in glob.glob(cle(v,p)+".?.*"): os.remove(f)
    print("FINI",v,flush=True)
def mots(t,x,t0):
    """Début de chaque mot : temps voisé réparti selon la longueur des mots, silences sautés."""
    v=np.cumsum(rms(x)>.012); v=v/v[-1]; ws=t.split(" ")
    p=np.array([max(1.6,len(re.sub(r"\W","",w))*.9+.8) if re.search(r"\w",w) else .01 for w in ws]); c=(np.cumsum(p)-p)/p.sum()
    return [round(t0+int(np.searchsorted(v,f+1e-9))*.01,2) for f in c]
def tel(x):
    """Voix au bout du fil : bande étroite, comme dans un combiné."""
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=1/(1+(280/np.maximum(f,1))**4)/(1+(f/3400)**8); return np.fft.irfft(X,len(x))*1.12
def monter():
    out={}; os.makedirs(ICI+"/audio",exist_ok=True)
    for n,c,a in versions():
        piste=np.zeros(SR*90,np.float32); t=.12; L=[]; court=len(c["lines"])==1
        for i,(r,texte) in enumerate(c["lines"]):
            if r=="tiers" and not any(l["who"]=="tiers" for l in L):   # l'appel sonne
                debut=round(t+.2,2)
                for k in (.4,1.7):
                    u=np.arange(int(.75*SR))/SR; b=.035*np.sin(2*np.pi*440*u)*np.minimum(1,np.minimum(u,.75-u)/.03); d=int((t+k)*SR); piste[d:d+len(b)]+=b
                t+=2.75; c["appel"]=[debut,0]
            if c.get("tiers") and i and c["lines"][i-1][0]=="agent" and r=="agent" and L[-2]["who"]=="tiers": c["appel"][1]=round(t+.1,2); t+=.7   # il raccroche et revient
            v=qui(c,r,a); l={"who":r,"start":round(t,2),"text":texte.replace(" | "," "),"words":[]}
            for p in texte.split(" | "):
                x=lire(cle(v,p)+".wav"); l["words"]+=mots(p,x,t); y=tel(x) if v not in SOURCE else x
                d=int(t*SR); piste[d:d+len(y)]+=y; t+=len(y)/SR+(.1 if p[-1]=="," else .22)
            l["end"]=round(t-.22,2); L.append(l); t+=.22
        x=piste[:int((t+(-.15 if court else .1))*SR)]; ecrire(f"{B}/{n}.wav",x)
        subprocess.run(["ffmpeg","-loglevel","error","-y","-i",f"{B}/{n}.wav","-af","highpass=f=70,acompressor=threshold=-20dB:ratio=2:attack=8:release=120,volume=5dB,alimiter=limit=0.8:level=false","-ar","24000","-ac","1","-b:a","56k",f"{ICI}/audio/{n}.mp3"],check=True)
        e=rms(x,SR//20); e=np.minimum(9,np.round(e/max(.09,np.percentile(e,97))*9)).astype(int)
        out[n]={"duration":round(len(x)/SR,2),"env":"".join(map(str,e)),"lines":L,**({"appel":c["appel"]} if "appel" in c else {})}; print(n,out[n]["duration"],out[n].get("appel",""))
    json.dump(out,open(ICI+"/audio/voix.json","w"),ensure_ascii=False)
if __name__=="__main__": generer(sys.argv[2]) if sys.argv[1]=="phrases" else monter()
