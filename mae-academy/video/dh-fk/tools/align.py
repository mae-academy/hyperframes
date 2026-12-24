import os, re, sys, subprocess, numpy as np
from pocketsphinx import Decoder, get_model_path
mp = get_model_path()
OOV = {"kinematics":"K IH N AH M AE T IH K S","revolute":"R EH V AH L UW T","scara":"S K EH R AH","torques":"T AO R K S","trigonometric":"T R IH G AH N AH M EH T R IH K"}
FIX = [("D-H","d h"),("Post-multiply","post multiply"),("Chapter 3","chapter three"),("D–H","d h")]
def words_of(text):
    t = text
    for a,b in FIX: t = t.replace(a,b)
    t = re.sub(r"[|◆]"," ",t)
    return [w.lower() for w in re.findall(r"[A-Za-z']+",t)]
def load16k(path):
    r = subprocess.run(["ffmpeg","-v","error","-i",path,"-ac","1","-ar","16000","-f","s16le","-"],capture_output=True,check=True)
    return r.stdout
def align(path, text):
    ws = words_of(text)
    d = Decoder(hmm=os.path.join(mp,"en-us","en-us"), dict=os.path.join(mp,"en-us","cmudict-en-us.dict"), samprate=16000, loglevel="FATAL")
    for w,p in OOV.items(): d.add_word(w,p,True)
    d.set_align_text(" ".join(ws))
    raw = load16k(path)
    d.start_utt(); d.process_raw(raw, False, True); d.end_utt()
    segs = [(s.word, s.start_frame/100.0, (s.end_frame+1)/100.0) for s in d.seg()]
    return ws, segs
if __name__ == "__main__":
    sys.path.insert(0,"../script"); from vo_script import BLOCKS
    n = int(sys.argv[1]); ws,segs = align(sys.argv[2], BLOCKS[n-1][2]); print(len(ws)); 
    for s in segs: print(s)
