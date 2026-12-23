"""Redonne à des phrases le timbre d'un enregistrement modèle (kNN-VC, licence MIT).
   python3 convertir.py modele.wav entree1.wav sortie1.wav [entree2 sortie2 ...]
   Demande torch, et dans ~/vc : knn-vc-master, WavLM-Large.pt, g.pt (github.com/bshall/knn-vc)."""
import sys,json,os,wave; V=os.path.expanduser("~/vc"); sys.path.insert(0,V+"/knn-vc-master")
import numpy as np, torch
from hifigan.models import Generator; from hifigan.utils import AttrDict
from wavlm.WavLM import WavLM,WavLMConfig
torch.set_num_threads(int(os.environ.get("FILS","2"))); torch.set_grad_enabled(False)
def lire(p):
    with wave.open(p) as f: return torch.from_numpy(np.frombuffer(f.readframes(f.getnframes()),np.int16).astype(np.float32)/32768)
c=torch.load(V+"/WavLM-Large.pt",map_location="cpu",weights_only=True); w=WavLM(WavLMConfig(c["cfg"])); w.load_state_dict(c["model"]); w.eval(); del c
g=Generator(AttrDict(json.load(open(V+"/knn-vc-master/hifigan/config_v1_wavlm.json")))); g.load_state_dict(torch.load(V+"/g.pt",map_location="cpu",weights_only=True)["generator"]); g.eval(); g.remove_weight_norm()
def traits(x): return w.extract_features(x[None],output_layer=6,ret_layer_results=False)[0][0]
m=lire(sys.argv[1]); M=torch.cat([traits(b) for b in m.split(16000*15) if len(b)>8000]); Mn=torch.nn.functional.normalize(M,dim=-1); K=int(os.environ.get("K","4"))
for a,b in zip(sys.argv[2::2],sys.argv[3::2]):
    q=traits(lire(a)); s=torch.nn.functional.normalize(q,dim=-1)@Mn.T; k=s.topk(K,-1); y=g(M[k.indices].mean(1)[None])[0].squeeze().numpy()
    y=y/np.abs(y).max()*.8
    with wave.open(b,"wb") as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(16000); f.writeframes((y*32767).astype(np.int16).tobytes())
    print(b,round(len(y)/16000,2),flush=True)
