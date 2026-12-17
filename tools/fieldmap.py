#!/usr/bin/env python3
"""สร้าง assets/fieldmap.json จากแบบ ภ.ง.ด.50 ฉบับทางการ (assets/CIT50_form.pdf)
ตำแหน่งช่องและช่องตัวเลขแต่ละหลักอ่านจากเส้นกรอบจริงบนหน้า PDF"""
import json, subprocess, sys, os, collections
import numpy as np, pypdf
from PIL import Image
PDF = sys.argv[1] if len(sys.argv)>1 else 'assets/CIT50_form.pdf'
OUT = sys.argv[2] if len(sys.argv)>2 else 'assets/fieldmap.json'
DPI=400; S=DPI/72
tmp='/tmp/_pnd50_render'; os.makedirs(tmp,exist_ok=True)
subprocess.run(['pdftoppm','-r',str(DPI),'-gray','-png',PDF,tmp+'/p'],check=True)
rd=pypdf.PdfReader(PDF)
H=float(rd.pages[0].mediabox.height)
imgs={}
def img(pg):
    if pg not in imgs:
        f=[x for x in os.listdir(tmp) if x.startswith('p-') and int(x[2:-4])==pg][0]
        imgs[pg]=np.array(Image.open(f'{tmp}/{f}').convert('L'))
    return imgs[pg]
def cells(pg,rect,minw):
    x0,y0,x1,y1=rect; im=img(pg)
    yt=int((H-y1)*S); yb=int((H-y0)*S); h=yb-yt
    band=im[yt+int(h*.15):yt+int(h*.85), max(0,int((x0-3)*S)):int((x1+3)*S)]
    dark=(band<200).mean(axis=0)
    xs=[i for i,v in enumerate(dark) if v>0.3]
    g=[];cur=[]
    for i in xs:
        if cur and i-cur[-1]>2: g.append(sum(cur)/len(cur)); cur=[]
        cur.append(i)
    if cur: g.append(sum(cur)/len(cur))
    b=[x0-3+v/S for v in g]
    return [[round(a,2),round(c,2)] for a,c in zip(b,b[1:]) if c-a>=minw]

cat=[]
for pi,p in enumerate(rd.pages):
    for a in p['/Annots'].get_object():
        a=a.get_object()
        if a.get('/Subtype')!='/Widget': continue
        n=a.get('/T'); par=a.get('/Parent')
        if par is not None:
            pn=par.get_object().get('/T'); n=f"{pn}.{n}" if n else pn
        ft=str(a.get('/FT') or (par.get_object().get('/FT') if par else ''))
        rect=[round(float(v),1) for v in a['/Rect']]
        ex=None
        if ft=='/Btn':
            ap=a.get('/AP')
            if ap and '/N' in ap:
                ks=[k for k in ap['/N'].keys() if k!='/Off']; ex=ks[0][1:] if ks else None
        cat.append(dict(page=pi+1,name=str(n),ft=ft,rect=rect,ex=ex))
byname=collections.defaultdict(list)
for f in cat: byname[f['name']].append(f)
F={}   # key -> entry
def text(key,name,kind='text',minw=6,size=None):
    f=byname[name][0]; e=dict(page=f['page'],rect=f['rect'],kind=kind)
    if kind in('comb','amt','int'): 
        e['cells']=cells(f['page'],f['rect'],minw)
    if size: e['size']=size
    F[key]=e
def radio(key,name,labels):
    # labels: list of export-values in order of choice meaning; returns opts by meaning index
    fs=byname[name]; F[key]=dict(page=fs[0]['page'],kind='radio',opts={str(m):f['rect'] for m,f in zip(labels,[next(x for x in fs if x['ex']==l) for l in labels])})
# ---- หน้า 1
text('tin','1','comb',9); text('name','2'); text('a_bld','3'); text('a_room','4'); text('a_floor','5')
text('a_village','6'); text('a_no','7'); text('a_moo','8'); text('a_soi','9'); text('a_junction','10'); text('a_road','Text10.1')
text('a_tambon','11'); text('a_amphoe','12'); text('a_prov','13'); text('a_zip','14','comb',6); text('tel','15'); text('web','166.1'); text('email1','166.2'); text('email2','166.3')
text('from_d','17','comb',6); text('from_m','18','comb',6); text('from_y','19','comb',6)
text('to_d','20','comb',6); text('to_m','21','comb',6); text('to_y','22','comb',6)
radio('ftype','Group1',['Choice1','Choice2','Choice3']); text('ftype_n','Text1','comb',6)
for i in range(1,7): text(f'status{i}',f'comb_{44+i}','text')
text('biz1a','23.1');text('biz1b','23.2');text('biz2a','23.3');text('biz2b','23.4');text('biz3a','23.5');text('biz3b','23.6')
text('isic1','24','comb',6);text('isic2','26','comb',6);text('isic3','28','comb',6)
text('disc_yes','comb_51','text'); text('disc_no','comb_52','text')
text('pay_int','Text2000-1','int',6); text('pay_sat','Text3','int',6)
text('over_int','Text2000','int',6); text('over_sat','Text3-2','int',6)
for k,n in dict(refund_n1='29',refund_p1='30',refund_n2='31',refund_p2='32',cert_n1='37',cert_p1='36',cert_n2='38',cert_p2='39',aud_name='44',acc_name='44-2').items(): text(k,n)
for k,n in dict(refund_d='33',refund_m='34',refund_y='35',cert_d='40',cert_m='41',cert_y='42',aud_d='46',aud_m='47',aud_y='48').items(): text(k,n,'comb',6)
text('aud_tin','43','comb',9); text('aud_reg','45','comb',6); text('audfirm_tin','49','comb',9); text('acc_tin','50','comb',9); text('accfirm_tin','52','comb',9)
# ---- หน้า 2 (รายการ 1)
radio('cur','Group4',['Choice1','Choice2'])
radio('t1','Group5',['Choice1','Choice2','Choice3']); text('t1_amt','Text661','amt',6.5)
radio('case','Group21',['Choice1','Choice2','Choice3']); radio('red','Group6',['Choice1','Choice2','Choice3','Choice4','Choice5','Choice6','Choice17'])
text('t_tax','662','amt',6.5)
for i,n in enumerate(['663','664','665','666','667','668'],1): text(f't_d{i}',n,'amt',6.5)
text('t_dsum','669','amt',6.5); radio('t4','Group7',['Choice1','Choice2']); text('t4_amt','670','amt',6.5); text('t5_amt','671','amt',6.5)
radio('t6','Group8',['Choice1','Choice2']); text('t6_amt','672','amt',6.5)
# ---- ตารางสามคอลัมน์
def grid(pg,tabs):
    tx=[f for f in cat if f['page']==pg and f['ft']=='/Tx' and f['name'].startswith('Text') and f['rect'][2]-f['rect'][0]>90]
    rows=[]
    for f in sorted(tx,key=lambda f:-(f['rect'][1]+f['rect'][3])/2):
        yc=(f['rect'][1]+f['rect'][3])/2
        for r in rows:
            if abs(r[0]-yc)<9: r[1].append(f);break
        else: rows.append([yc,[f]])
    i=0
    for tab,n in tabs:
        for rn in range(1,n+1):
            r=sorted(rows[i][1],key=lambda f:f['rect'][0]); i+=1
            cols=['c','d','e'] if len(r)==3 else ['e']
            for c,f in zip(cols,r):
                F[f'{tab}.{rn}.{c}']=dict(page=pg,rect=f['rect'],kind='amt',cells=cells(pg,f['rect'],6.5))
    assert i==len(rows),(pg,i,len(rows))
grid(3,[('s2',21),('s3',9)]); grid(4,[('s4',17),('s5',7),('s6',5)]); grid(5,[('s7',24),('s8',7)])
radio('s2r3','Group100',['0','1']); radio('s2r9','Group101',['1','0']); radio('s2r21','Group9',['Choice1','Choice2'])
# ---- งบดุล หน้า 6
bs=['Text35.210','Text35.211','Text35.212','Text35.213','Text35.214','Text35.215','Text35.216','Text35.217','Text35.218','Text35.219','Text35.220','Text35.221','Text35.222','Text35.223','Text35.224','Text35.225','Text35.226']
keys=['a1','a2','a3','a4','a5','a6','a7','a8','a9','TA','l1','l2','l3','l4','l5','l6','TL']
for k,n in zip(keys,bs): text('bs_'+k,n,'amt',6.5)
text('bs_reg','Text35.227','text'); text('bs_e1','Text35.2241','amt',6.5); text('bs_e2','Text35.2251','amt',6.5); text('bs_e3','Text35.2261','amt',6.5)
text('bs_TE','Text35.2242','amt',6.5); text('bs_TLE','Text35.2252','amt',6.5); radio('bs_e3r','Group91',['Choice1','Choice2'])
for k,n in dict(att1='Text36.1',att2='Text36.2',att3='Text36.3',att4='Text36.4',att5='Text361.5',att6='Text36.6',att7='Text36.91',att8a='Text36.9',att8b='Text36.10').items(): text(k,n,'comb',5)
text('att8a_t','Text36.7'); text('att8b_t','Text36.8')
radio('aud1','Group92',['Choice1','Choice2','Choice3','Choice4']); radio('aud2','Group93',['Choice1','Choice2'])
# ---- หน้า 7
text('n_name','Text36.11')
for k,n in dict(n_fd='Text475',n_fm='Text476',n_fy='Text477',n_td='Text478',n_tm='Text479',n_ty='Text480',n_sd='Text491',n_sm='Text492',n_sy='Text493',a_d='Text499',a_m='Text500',a_y='Text501').items(): text(k,n,'comb',6)
for i,g in enumerate(['991','992','993','994'],1):
    radio(f'q{i}',f'Group{g}',['1','2'] if g!='991' else ['Choice1','Choice2']); text(f'q{i}r',f'Text48{i}')
radio('q5',  'Group995',['Choice1','Choice2']) if False else None
fs=byname['Group995']; F['q5']=dict(page=7,kind='radio',opts={'1':next(x for x in fs if x['ex']=='1')['rect'],'2':next(x for x in fs if x['ex']=='2')['rect']})
fs=byname['Group994']
text('q5r1','Text485'); text('q5r2','Text486')
for k,n in dict(n_sig1='Text487',n_pos1='Text488',n_sig2='Text489',n_pos2='Text490',a_find1='Text494',a_find2='Text495',a_other1='Text496',a_other2='Text497',a_sig='Text498').items(): text(k,n)
# group992.. export '1','2' ; 991 'Choice1/2' (handled above)
# วันที่/เดือน/ปี และเลขทะเบียน: ถ้าตรวจเส้นแบ่งช่องไม่พบ (เส้นจาง) ให้แบ่งกรอบเป็นช่องเท่าๆ กัน
def even(k,n):
    e=F[k]
    if len(e.get('cells',[]))!=n:
        x0,y0,x1,y1=e['rect']; w=(x1-x0)/n
        e['cells']=[[round(x0+i*w,2),round(x0+(i+1)*w,2)] for i in range(n)]
for k,e in F.items():
    if e['kind']!='comb': continue
    if k.endswith('d') or k.endswith('_d') or k.endswith('m') or k.endswith('_m'):
        if k not in('a_bld',): even(k,2)
    elif k.endswith('y') or k.endswith('_y'): even(k,4)
even('aud_reg',8)
# ตรวจ: จำนวนช่องตัวเลข
bad=[k for k,v in F.items() if v['kind']=='amt' and len(v['cells'])!=13]
print('amt fields',sum(v['kind']=='amt' for v in F.values()),'bad cell counts:',[(k,len(F[k]['cells'])) for k in bad][:20])
print('tin cells',len(F['tin']['cells']),'zip',len(F['a_zip']['cells']),'date',len(F['from_d']['cells']),len(F['from_y']['cells']),'pay_int',len(F['pay_int']['cells']),'pay_sat',len(F['pay_sat']['cells']),'att1',len(F['att1']['cells']))
json.dump(dict(pageH=H,fields=F),open(OUT,'w'),ensure_ascii=False,separators=(',',':'))
print(len(F),'fields ->',OUT)
