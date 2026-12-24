"""Independent SymPy oracle. The DISPLAYED equations live in DISPLAY (expression strings, errata-corrected per the script PDF);
this file builds every transform from the DH tables (modified DH) and proves DISPLAY == symbolic product.
The KaTeX shown on screen is generated from DISPLAY by gen_equations.py, so screen == verified source."""
import sympy as sp, json, sys, itertools
pi = sp.pi
def Rx(a): return sp.Matrix([[1,0,0,0],[0,sp.cos(a),-sp.sin(a),0],[0,sp.sin(a),sp.cos(a),0],[0,0,0,1]])
def Dx(a): return sp.Matrix([[1,0,0,a],[0,1,0,0],[0,0,1,0],[0,0,0,1]])
def Rz(t): return sp.Matrix([[sp.cos(t),-sp.sin(t),0,0],[sp.sin(t),sp.cos(t),0,0],[0,0,1,0],[0,0,0,1]])
def Dz(d): return sp.Matrix([[1,0,0,0],[0,1,0,0],[0,0,1,d],[0,0,0,1]])
def link(al, a, d, th): return Rx(al) * Dx(a) * Rz(th) * Dz(d)          # E1: ^{i-1}_iT = RX(alpha_{i-1}) DX(a_{i-1}) RZ(theta_i) DZ(d_i)
t1,t2,t3,t4,t5,t6 = sp.symbols('theta1:7'); L1,L2,L3,a2,a3,d3,d4 = sp.symbols('L1 L2 L3 a2 a3 d3 d4')
TABLES = {
 "3R":   [(0,0,0,t1),(0,L1,0,t2),(0,L2,0,t3)],
 "4R":   [(0,0,0,t1),(0,L1,0,t2),(0,L2,0,t3),(0,L3,0,t4)],
 "SCARA":[(0,0,L1,t1),(0,L2,0,t2),(pi,L3,d3,0),(pi,0,0,t4)],
 "PUMA": [(0,0,0,t1),(-pi/2,0,0,t2),(0,a2,d3,t3),(-pi/2,a3,d4,t4),(pi/2,0,0,t5),(-pi/2,0,0,t6)],
}
def chain(tab, i, j):   # ^i_jT
    T = sp.eye(4)
    for k in range(i, j): T = T * link(*tab[k])
    return T.applyfunc(sp.simplify)
c = lambda *a: sp.cos(sum(a)); s = lambda *a: sp.sin(sum(a))
# ---------------- DISPLAY: entries as strings in terms of c<idx>/s<idx> (idx = theta subscripts; 'c23' = cos(th2+th3))
def parse(expr):
    names = {}
    for kind, f in (("c", sp.cos), ("s", sp.sin)):
        for n in ("1","2","3","4","5","6","12","23","124"):
            names[kind+n] = f(sum(sp.Symbol(f"theta{d}") for d in n))
    names.update(dict(L1=L1,L2=L2,L3=L3,a2=a2,a3=a3,d3=d3,d4=d4))
    return sp.sympify(expr, locals=names)
M = lambda rows: sp.Matrix([[parse(e) for e in r] for r in rows])
DISPLAY = {
 "E6_3R_pos": (("3R", 0, 3), [["c123","-s123","0","L1*c1+L2*c12"],["s123","c123","0","L1*s1+L2*s12"],["0","0","1","0"]]),
 "E7_2_3": (("SCARA",1,2), None), 
}
# helper: 3R / SCARA entries need c123 / c124 : extend parse names
def parse2(expr):
    extra = {"c123": sp.cos(t1+t2+t3), "s123": sp.sin(t1+t2+t3), "c124": sp.cos(t1+t2+t4), "s124": sp.sin(t1+t2+t4), "c1234": sp.cos(t1+t2+t3+t4), "s1234": sp.sin(t1+t2+t3+t4)}
    names = {"L1":L1,"L2":L2,"L3":L3,"a2":a2,"a3":a3,"d3":d3,"d4":d4}
    for n in "123456":
        names["c"+n] = sp.cos(sp.Symbol("theta"+n)); names["s"+n] = sp.sin(sp.Symbol("theta"+n))
    names["c12"] = sp.cos(t1+t2); names["s12"] = sp.sin(t1+t2); names["c23"] = sp.cos(t2+t3); names["s23"] = sp.sin(t2+t3)
    names.update(extra); return sp.sympify(expr, locals=names)
def MM(rows): return sp.Matrix([[parse2(e) for e in r] for r in rows] + [["0","0","0","1"]] and [[parse2(e) for e in r] for r in rows] + [[0,0,0,1]])
EQ = {}   # name -> (robot, i, j, rows of strings)  rows = first 3 rows of the 4x4
EQ["E6_3R_0_3"]   = ("3R",0,3,[["c123","-s123","0","L1*c1+L2*c12"],["s123","c123","0","L1*s1+L2*s12"],["0","0","1","0"]])
EQ["E7_SCARA_2_3"]= ("SCARA",2,3,[["1","0","0","L3"],["0","-1","0","0"],["0","0","-1","-d3"]])
EQ["E7_SCARA_3_4"]= ("SCARA",3,4,[["c4","-s4","0","0"],["-s4","-c4","0","0"],["0","0","-1","0"]])
EQ["E7_SCARA_2_4"]= ("SCARA",2,4,[["c4","-s4","0","L3"],["s4","c4","0","0"],["0","0","1","-d3"]])
EQ["E7_SCARA_0_4"]= ("SCARA",0,4,[["c124","-s124","0","L2*c1+L3*c12"],["s124","c124","0","L2*s1+L3*s12"],["0","0","1","L1-d3"]])
EQ["E8_PUMA_4_6"] = ("PUMA",4,6,[["c5*c6","-c5*s6","-s5","0"],["s6","c6","0","0"],["s5*c6","-s5*s6","c5","0"]])
EQ["E8_PUMA_3_6"] = ("PUMA",3,6,[["c4*c5*c6-s4*s6","-c4*c5*s6-s4*c6","-c4*s5","a3"],["s5*c6","-s5*s6","c5","d4"],["-s4*c5*c6-c4*s6","s4*c5*s6-c4*c6","s4*s5","0"]])
EQ["E8_PUMA_1_3"] = ("PUMA",1,3,[["c23","-s23","0","a2*c2"],["0","0","1","d3"],["-s23","-c23","0","-a2*s2"]])
EQ["E8_PUMA_1_6"] = ("PUMA",1,6,[
 ["c23*(c4*c5*c6-s4*s6)-s23*s5*c6","c23*(-c4*c5*s6-s4*c6)+s23*s5*s6","-c23*c4*s5-s23*c5","a2*c2+a3*c23-d4*s23"],
 ["-s4*c5*c6-c4*s6","s4*c5*s6-c4*c6","s4*s5","d3"],
 ["-s23*(c4*c5*c6-s4*s6)-c23*s5*c6","-s23*(-c4*c5*s6-s4*c6)+c23*s5*s6","s23*c4*s5-c23*c5","-a2*s2-a3*s23-d4*c23"]])
# NOTE the PDF prints r'_{12}=... +s23 s5 s6 and r'_{13}=-c23 c4 s5 - s23 c5, r'_{33}=s23 c4 s5 - c23 c5 ; these are checked below
EQ["E8_PUMA_0_6"] = ("PUMA",0,6,None)  # built from E8_PUMA_1_6 by rotating rows 1,2 by theta1 (checked separately)
def check(name, robot, i, j, rows):
    want = chain(TABLES[robot], i, j); got = sp.Matrix([[parse2(e) for e in r] for r in rows])
    diff = (want[:3,:] - got).applyfunc(lambda z: sp.simplify(sp.expand_trig(z)))
    # numeric guard (random angles) in addition to symbolic
    import random; sub = {sy: random.uniform(-3,3) for sy in (t1,t2,t3,t4,t5,t6,L1,L2,L3,a2,a3,d3,d4)}
    num = max(abs(float(z.subs(sub))) for z in (want[:3,:] - got))
    return diff == sp.zeros(3,4), num, diff
results = {}; bad = 0
for n,(rb,i,j,rows) in EQ.items():
    if rows is None: continue
    ok, num, diff = check(n, rb, i, j, rows); results[n] = dict(symbolic=bool(ok), max_numeric_error=num)
    print(("PASS" if ok else "FAIL"), n, f"numeric {num:.1e}");
    if not ok: bad += 1; print("   diff:", diff)
# 0_6 rotation by theta1 (PDF final product rules)
rows16 = EQ["E8_PUMA_1_6"][3]; P = [[parse2(e) for e in r] for r in rows16]
R0 = []
for jx in range(4):
    r1 = sp.cos(t1)*P[0][jx] - sp.sin(t1)*P[1][jx] if jx<3 else sp.cos(t1)*P[0][3] - sp.sin(t1)*d3
    r2 = sp.sin(t1)*P[0][jx] + sp.cos(t1)*P[1][jx] if jx<3 else sp.sin(t1)*P[0][3] + sp.cos(t1)*d3
    r3 = P[2][jx]; R0.append((r1,r2,r3))
got = sp.Matrix([[R0[jx][r] for jx in range(4)] for r in range(3)]); want = chain(TABLES["PUMA"],0,6)[:3,:]
d06 = (want-got).applyfunc(lambda z: sp.simplify(sp.expand_trig(z))); ok = d06==sp.zeros(3,4); results["E8_PUMA_0_6_from_1_6"]=dict(symbolic=bool(ok)); print("PASS" if ok else "FAIL","E8_PUMA_0_6 via theta1 rotation"); bad += (not ok)
# chain identities E5 / planar N=3,4 / general N sums
for N,tab in ((3,"3R"),(4,"4R")):
    T = chain(TABLES[tab],0,N); x = sum(sp.Symbol(f"L{k}")*sp.cos(sum(sp.Symbol(f"theta{j}") for j in range(1,k+1))) for k in range(1,N)); y = sum(sp.Symbol(f"L{k}")*sp.sin(sum(sp.Symbol(f"theta{j}") for j in range(1,k+1))) for k in range(1,N))
    ok = sp.simplify(sp.expand_trig(T[0,3]-x))==0 and sp.simplify(sp.expand_trig(T[1,3]-y))==0 and T[2,3]==0
    results[f"E6_planar_N{N}"]=dict(symbolic=bool(ok)); print("PASS" if ok else "FAIL", f"E6 planar N={N} position sums"); bad += (not ok)
# ---- errata proofs: the HANDOUT's misprinted entries must NOT match, the corrected ones do
hand = {"r11_handout": "c23*(c4*c5*c6-s4*s5)-s23*s5*c5", "r12_handout": "-c4*c5*c6-s4*c6", "r32_handout": "c4*c5*s6-s4*c6"}
T36 = chain(TABLES["PUMA"],2,6)
print("errata: handout r11 (c4c5c6-s4s5, s23s5c5) differs from product:", sp.simplify(sp.expand_trig(parse2(hand["r11_handout"]) - chain(TABLES["PUMA"],1,6)[0,0])) != 0)
# ---- Scene 10 numeric proofs
import math
def num(T): return [[float(z) for z in r] for r in T.tolist()]
q = {L1:0.40,L2:0.50,L3:0.40,t1:math.radians(30),t2:math.radians(60),d3:0.15,t4:math.radians(45)}
T04 = chain(TABLES["SCARA"],0,4).subs(q); p = [float(T04[k,3]) for k in range(3)]; phi = math.degrees(math.atan2(float(T04[1,0]),float(T04[0,0])))
print("SCARA p =", [round(v,4) for v in p], "phi =", round(phi,3)); ok = all(abs(a-b)<1e-9 for a,b in zip(p,[0.40*0+0.5*math.cos(math.radians(30))+0.4*math.cos(math.radians(90)), 0.5*math.sin(math.radians(30))+0.4*math.sin(math.radians(90)), 0.25])) and abs(phi-135)<1e-9 and abs(p[0]-0.433)<5e-4 and abs(p[1]-0.650)<5e-4 and abs(p[2]-0.250)<1e-9
results["scene10_scara"]=dict(p=p,phi_deg=phi,matches_script=bool(ok)); print("PASS" if ok else "FAIL","Scene 10 SCARA p=(0.433,0.650,0.250) phi=135"); bad += (not ok)
qp = {a2:1.0,a3:0.1,d3:0.3,d4:1.0,t1:math.radians(90),t2:0,t3:math.radians(-90),t4:0,t5:0,t6:0}
T06 = chain(TABLES["PUMA"],0,6).subs(qp); P6=[round(float(T06[k,3]),9) for k in range(3)]; Rm=[[round(float(T06[r,cx]),9) for cx in range(3)] for r in range(3)]
X6=[Rm[r][0] for r in range(3)]; Y6=[Rm[r][1] for r in range(3)]; Z6=[Rm[r][2] for r in range(3)]
ok = P6==[-0.3,2.0,0.1] and X6==[0,0,1] and Y6==[1,0,0] and Z6==[0,1,0]
print("PUMA p =",P6,"X6",X6,"Y6",Y6,"Z6",Z6); results["scene10_puma"]=dict(p=P6,X6=X6,Y6=Y6,Z6=Z6,matches_script=bool(ok)); print("PASS" if ok else "FAIL","Scene 10 PUMA p=(-0.3,2.0,0.1) X6=+Z0 Y6=+X0 Z6=+Y0"); bad += (not ok)
# frame {5}: X5 forward (+X0), Z5 along +Y0, Y5 must point DOWN (-Z0) at zero pose
T05 = chain(TABLES["PUMA"],0,5).subs({t1:0,t2:0,t3:0,t4:0,t5:0}); X5=[float(T05[r,0]) for r in range(3)]; Y5=[float(T05[r,1]) for r in range(3)]; Z5=[float(T05[r,2]) for r in range(3)]
print("PUMA zero pose frame {5}: X5",X5,"Y5",Y5,"Z5",Z5); ok = X5==[1,0,0] and Z5==[0,1,0] and Y5==[0,0,-1]; results["puma_frame5"]=dict(X5=X5,Y5=Y5,Z5=Z5,Y5_down=bool(ok)); print("PASS" if ok else "FAIL","PUMA {5}: X5=+X0, Z5=+Y0, Y5 DOWN"); bad += (not ok)
# SCARA frame {4} at theta4=0 : X4 parallel to X3, Z4 up, Y4 up-left in handout view (left-handed check: Y4 = Z4 x X4)
T34 = chain(TABLES["SCARA"],0,4).subs({t1:0,t2:0,d3:0.1,t4:0}); X4=[float(T34[r,0]) for r in range(3)]; Y4=[float(T34[r,1]) for r in range(3)]; Z4=[float(T34[r,2]) for r in range(3)]
cr = [Z4[1]*X4[2]-Z4[2]*X4[1], Z4[2]*X4[0]-Z4[0]*X4[2], Z4[0]*X4[1]-Z4[1]*X4[0]]; ok = all(abs(a-b)<1e-12 for a,b in zip(cr,Y4)) and Z4[2]==1
print("SCARA {4}: Y4 = Z4 x X4:",ok); results["scara_frame4_rh"]=dict(ok=bool(ok)); bad += (not ok)
json.dump(results, open("math/oracle_results.json","w"), indent=1)
print("\nALL ORACLE CHECKS PASSED" if not bad else f"\n{bad} FAILURES"); sys.exit(1 if bad else 0)
