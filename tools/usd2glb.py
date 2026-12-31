"""NVIDIA SimReady USD -> web GLB (one primitive per material, Y-up, metres, base at y=0, centred)."""
import sys,glob,os,json,struct,io,subprocess,re
import numpy as np
from PIL import Image
from pxr import Usd,UsdGeom,UsdShade,Gf
Image.MAX_IMAGE_PIXELS=None
D,O=sys.argv[1],sys.argv[2]
CFG=json.load(open(sys.argv[3]))
def matinfo(mat):
    base=dict(col=(1,1,1),alb=None,orm=None,nor=None,rough=.6,metal=0.,op=1.,emi=None,scale=(1,1))
    if not mat: base['col']=(.6,.6,.6); return base
    shs=[UsdShade.Shader(p) for p in Usd.PrimRange(mat.GetPrim(),Usd.TraverseInstanceProxies()) if p.GetTypeName()=='Shader']
    S=None
    for s in shs:
        v={i.GetBaseName():i.Get() for i in s.GetInputs()}
        if 'diffuse_texture' in v or 'diffuse_color_constant' in v or 'reflection_roughness_constant' in v or s.GetPrim().GetName().startswith('Omni'): S=v
    if S is None:
        for s in shs:
            v={i.GetBaseName():i.Get() for i in s.GetInputs()}
            n=s.GetPrim().GetName().lower()
            if 'file' in v and v['file']:
                k='alb' if 'alb' in n or 'diff' in n or 'color' in n else 'orm' if 'orm' in n else 'nor' if 'nor' in n else None
                if k: base[k]=v['file'].path
            if v.get('diffuseColor') is not None: base['col']=tuple(v['diffuseColor'])
            if v.get('opacity') is not None: base['op']=float(v['opacity'])
        return base
    t=lambda k: S[k].path if S.get(k) is not None and S[k].path else None
    base.update(alb=t('diffuse_texture'),nor=t('normalmap_texture'),orm=t('ORM_texture') if S.get('enable_ORM_texture') else None)
    c=np.array(S.get('diffuse_color_constant') or (.5,.5,.5),float); ti=np.array(S.get('diffuse_tint') or (1,1,1),float)
    base['col']=tuple(ti if base['alb'] else c*ti)
    if S.get('reflection_roughness_constant') is not None: base['rough']=float(S['reflection_roughness_constant'])
    if S.get('metallic_constant') is not None: base['metal']=float(S['metallic_constant'])
    if S.get('enable_opacity'): base['op']=float(S.get('opacity_constant') if S.get('opacity_constant') is not None else 1)
    if S.get('texture_scale') is not None: base['scale']=tuple(S['texture_scale'])
    return base
def corners(pv,interp,idx,nf,fvi,facec,n):
    if interp=='faceVarying': a=pv
    elif interp in('vertex','varying'): a=pv[fvi]
    elif interp=='uniform': a=pv[facec]
    else: a=np.repeat(pv[:1],n,0)
    return a
def convert(name,cfg):
    d=f'{D}/{name}/simready_usd'; st=Usd.Stage.Open(sorted(glob.glob(f'{d}/sm_*.usd*'))[0])
    tex={os.path.basename(p):p for p in glob.glob(f'{D}/{name}/**/*.*',recursive=True) if p.lower().endswith(('.png','.jpg','.jpeg')) and '.thumbs' not in p}
    xc=UsdGeom.XformCache(); mpu=UsdGeom.GetStageMetersPerUnit(st); zup=UsdGeom.GetStageUpAxis(st)=='Z'
    groups={}
    def add(info,P,N,U):
        key=json.dumps({k:(v if not isinstance(v,tuple) else [round(float(x),3) for x in v]) for k,v in info.items()},sort_keys=True)
        groups.setdefault(key,[info,[],[],[]]); g=groups[key]; g[1].append(P);g[2].append(N);g[3].append(U)
    skip=re.compile(cfg['skip']) if cfg.get('skip') else None
    for p in Usd.PrimRange(st.GetPseudoRoot(),Usd.TraverseInstanceProxies()):
        if p.GetTypeName()!='Mesh': continue
        m=UsdGeom.Mesh(p); im=UsdGeom.Imageable(p)
        if im.ComputeVisibility()=='invisible' or im.ComputePurpose() in('guide','proxy'): continue
        if skip and skip.search(str(p.GetPath())): continue
        cnt=np.array(m.GetFaceVertexCountsAttr().Get() or []); fvi=np.array(m.GetFaceVertexIndicesAttr().Get() or [])
        if not len(cnt): continue
        pts=np.array(m.GetPointsAttr().Get(),float); M=np.array(xc.GetLocalToWorldTransform(p),float)
        pts=(np.c_[pts,np.ones(len(pts))]@M)[:,:3]*mpu
        n=len(fvi); start=np.r_[0,np.cumsum(cnt)[:-1]]; facec=np.repeat(np.arange(len(cnt)),cnt)
        # fan triangulation -> corner indices
        tris=[];tf=[]
        for k in range(1,cnt.max()-1):
            f=np.nonzero(cnt>k+1)[0]; tris.append(np.c_[start[f],start[f]+k,start[f]+k+1]); tf.append(f)
        tris=np.concatenate(tris);tf=np.concatenate(tf)
        flip=(m.GetOrientationAttr().Get()=='leftHanded')^(np.linalg.det(M[:3,:3])<0)
        if flip: tris=tris[:,::-1]
        api=UsdGeom.PrimvarsAPI(p); U=np.zeros((n,2))
        for nm in ('st','st0','UVMap','st_0','map1'):
            pv=api.GetPrimvar(nm)
            if pv and pv.HasValue(): U=corners(np.array(pv.ComputeFlattened(),float),pv.GetInterpolation(),0,0,fvi,facec,n); break
        N=None; pv=api.GetPrimvar('normals')
        if pv and pv.HasValue(): N=corners(np.array(pv.ComputeFlattened(),float),pv.GetInterpolation(),0,0,fvi,facec,n)
        elif m.GetNormalsAttr().Get(): N=corners(np.array(m.GetNormalsAttr().Get(),float),m.GetNormalsInterpolation(),0,0,fvi,facec,n)
        Pc=pts[fvi]
        if N is None or len(N)!=n:
            fn=np.cross(Pc[tris[:,1]]-Pc[tris[:,0]],Pc[tris[:,2]]-Pc[tris[:,0]]); vn=np.zeros_like(pts)
            for k in range(3): np.add.at(vn,fvi[tris[:,k]],fn)
            N=vn[fvi]
        else: N=N@np.linalg.inv(M[:3,:3]).T
        N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
        subs=UsdGeom.Subset.GetAllGeomSubsets(m); done=np.zeros(len(cnt),bool); parts=[]
        for s in subs:
            fi=np.array(s.GetIndicesAttr().Get() or [],int)
            if not len(fi): continue
            sm,_=UsdShade.MaterialBindingAPI(s.GetPrim()).ComputeBoundMaterial()
            if s.GetFamilyNameAttr().Get() not in(None,'','materialBind'): continue
            k=np.zeros(len(cnt),bool);k[fi]=1;k&=~done;done|=k; parts.append((sm,k))
        if not done.all(): parts.append((UsdShade.MaterialBindingAPI(p).ComputeBoundMaterial()[0],~done))
        for mt,k in parts:
            T=tris[k[tf]]
            if not len(T): continue
            info=matinfo(mt); u=U*np.array(info.pop('scale'))
            if info['alb'] and '<UDIM>' in info['alb']:
                uc=u[T].mean(1); tile=np.floor(uc).astype(int); ids=1001+tile[:,0]+10*tile[:,1]
                for q in np.unique(ids):
                    s=ids==q; T2=T[s].ravel(); i2=dict(info)
                    for a in('alb','orm','nor'):
                        if i2[a]: i2[a]=i2[a].replace('<UDIM>',str(q))
                    add(i2,Pc[T2],N[T2],u[T2]-np.array([(q-1001)%10,(q-1001)//10]))
            else: T2=T.ravel(); add(info,Pc[T2],N[T2],u[T2])
    allP=np.concatenate([np.concatenate(g[1]) for g in groups.values()])
    R=np.array([[1,0,0],[0,0,1],[0,-1,0]],float) if zup else np.eye(3)
    lo,hi=(allP@R.T).min(0),(allP@R.T).max(0); off=np.array([(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])
    # write
    B=bytearray(); views=[];accs=[];prims=[];mats=[];imgs=[];texs=[];cache={}
    def view(b,t=None):
        while len(B)%4: B.append(0)
        v={'buffer':0,'byteOffset':len(B),'byteLength':len(b)}
        if t: v['target']=t
        B.extend(b); views.append(v); return len(views)-1
    def img(path,kind,size):
        f=tex.get(os.path.basename(path)) if path else None
        if not f: return None
        if (f,kind) in cache: return cache[f,kind]
        I=Image.open(f)
        if I.mode in('I;16','I'): I=Image.fromarray((np.array(I)/257).astype('uint8'))
        a=(kind=='alb' and I.mode in('RGBA','LA') and np.array(I.getchannel('A').resize((64,64))).min()<250)
        I=I.convert('RGBA' if a else 'RGB'); s=min(1,size/max(I.size)); I=I.resize((max(4,int(I.width*s)),max(4,int(I.height*s))),Image.LANCZOS)
        b=io.BytesIO(); I.save(b,'WEBP',quality={'alb':80,'orm':70,'nor':82}[kind],method=6)
        imgs.append({'bufferView':view(b.getvalue()),'mimeType':'image/webp'}); texs.append({'sampler':0,'extensions':{'EXT_texture_webp':{'source':len(imgs)-1}}})
        cache[f,kind]=(len(texs)-1,a); return cache[f,kind]
    ntri=0; A=cfg.get('alb',512)
    for info,Ps,Ns,Us in groups.values():
        P=(np.concatenate(Ps)@R.T-off).astype('f4'); N=(np.concatenate(Ns)@R.T).astype('f4'); U=np.concatenate(Us).astype('f4'); U=np.c_[U[:,0],1-U[:,1]].astype('f4')
        K=np.c_[np.round(P*1e5),np.round(N*50),np.round(U*8192)].astype('i4'); K=np.ascontiguousarray(K).view(np.dtype((np.void,32))).ravel()
        _,fi,inv=np.unique(K,return_index=True,return_inverse=True); I=inv.ravel().astype('u4'); t=I.reshape(-1,3); t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]; ntri+=len(t)
        if not len(t): continue
        P,N,U=P[fi],N[fi],U[fi]; N[np.linalg.norm(N,axis=1)<.5]=(0,1,0)
        def acc(a,ty,ct,tg):
            x={'bufferView':view(a.tobytes(),tg),'componentType':ct,'count':len(a) if ty!='SCALAR' else a.size,'type':ty}
            if tg==34962 and ty=='VEC3': x['min']=a.min(0).tolist();x['max']=a.max(0).tolist()
            accs.append(x); return len(accs)-1
        at={'POSITION':acc(P,'VEC3',5126,34962),'NORMAL':acc(N,'VEC3',5126,34962),'TEXCOORD_0':acc(U,'VEC2',5126,34962)}; ix=acc(t.ravel(),'SCALAR',5125,34963)
        a=img(info['alb'],'alb',A); o=img(info['orm'],'orm',cfg.get('orm',256)); nn=img(info['nor'],'nor',cfg['nor']) if cfg.get('nor') else None
        pbr={'baseColorFactor':[*map(float,info['col']),info['op']],'roughnessFactor':1. if o else info['rough'],'metallicFactor':1. if o else info['metal']}
        if a: pbr['baseColorTexture']={'index':a[0]}
        if o: pbr['metallicRoughnessTexture']={'index':o[0]}
        mm={'pbrMetallicRoughness':pbr}
        if nn: mm['normalTexture']={'index':nn[0]}
        if info['op']<.99: mm['alphaMode']='BLEND'
        elif a and a[1]: mm['alphaMode']='MASK';mm['doubleSided']=True
        if cfg.get('double'): mm['doubleSided']=True
        mats.append(mm); prims.append({'attributes':at,'indices':ix,'material':len(mats)-1})
    G={'asset':{'version':'2.0','generator':'simready usd2glb','copyright':f'{name} (c) NVIDIA, SimReady Assets, CC BY 4.0, converted and simplified'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':name}],'meshes':[{'primitives':prims}],'materials':mats,'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':len(B)}]}
    if texs: G.update(textures=texs,images=imgs,samplers=[{'wrapS':10497,'wrapT':10497,'magFilter':9729,'minFilter':9987}],extensionsUsed=['EXT_texture_webp'],extensionsRequired=['EXT_texture_webp'])
    while len(B)%4:B.append(0)
    G['buffers'][0]['byteLength']=len(B); j=json.dumps(G).encode(); j+=b' '*(-len(j)%4)
    raw=f'{O}/raw/{name}.glb'; open(raw,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+B)
    out=f'{O}/glb/{cfg["id"]}.glb'; r=min(1,cfg['tris']/ntri)
    cmd=['gltfpack','-i',raw,'-o',out,'-vp','14','-vt','12','-vn','8']+(['-si',f'{r:.5f}','-se',str(cfg.get('err',.02)),'-sp'] if r<1 else [])
    x=subprocess.run(cmd,capture_output=True,text=True)
    if x.returncode: print(x.stdout,x.stderr)
    s=(hi-lo).round(2).tolist(); return dict(id=cfg['id'],src=name,size=s,tris_in=ntri,prims=len(prims),kb=os.path.getsize(out)//1024)
os.makedirs(O+'/raw',exist_ok=True);os.makedirs(O+'/glb',exist_ok=True)
only=sys.argv[4:]
for n,c in CFG.items():
    if only and c['id'] not in only: continue
    print(json.dumps(convert(n,c)),flush=True)
