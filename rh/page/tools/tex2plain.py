import re, sys
GREEK={'varphi':'phi','varepsilon':'epsilon','varrho':'rho','vartheta':'vartheta','ell':'ell'}
OPS={'le':' le ','ge':' ge ','ne':' ne ','neq':' ne ','in':' in ','to':' -> ','mapsto':' -> ','approx':' approx ','pm':'+- ','infty':'inf',
     'oplus':' (+) ','ltimes':' semidirect product with ','times':' x ','cdot':' * ','ldots':'...','cdots':'...','equiv':' equiv ',
     'implies':' => ','backslash':'\\','longrightarrow':' -> ','longmapsto':' -> ','subseteq':' subset of ','dagger':'dagger'}
DROP=['bigl','bigr','left','right','Big','nolimits','displaystyle','hline']
def grab(s,i):
    """s[i]=='{' -> (content, index after closing)"""
    assert s[i]=='{',(s,i)
    d=0
    for j in range(i,len(s)):
        if s[j]=='{': d+=1
        elif s[j]=='}':
            d-=1
            if d==0: return s[i+1:j], j+1
    raise ValueError(s)
def arg(s,i):
    while i<len(s) and s[i]==' ': i+=1
    if s[i]=='{': return grab(s,i)
    if s[i]=='\\':
        m=re.match(r'\\[A-Za-z]+',s[i:]); j=i+m.end()
        # include a following subscript
        if j<len(s) and s[j]=='_':
            if s[j+1]=='{': c,k=grab(s,j+1); return s[i:k],k
            return s[i:j+2], j+2
        return s[i:j], j
    return s[i], i+1
def simple(x): return re.fullmatch(r"[A-Za-z0-9.']+",x) is not None
def wrap(x): return x if simple(x) or re.fullmatch(r'[A-Za-z]+\([^()]*\)',x) else '('+x+')'
def conv(s):
    s=s.strip()
    out=''; i=0
    while i<len(s):
        c=s[i]
        if c=='\\':
            m=re.match(r'\\([A-Za-z]+)',s[i:])
            if not m:
                if i+1>=len(s): out+=' '; i+=1; continue
                nxt=s[i+1]
                if nxt in ',; !': out+=' '; i+=2; continue
                if nxt=='\\':
                    i+=2
                    mm=re.match(r'\[[^\]]*\]',s[i:])
                    if mm: i+=mm.end()
                    out+=' ; '; continue
                if nxt=='|':
                    j=s.index('\\|',i+2); out+='norm('+conv(s[i+2:j])+')'; i=j+2; continue
                if nxt in '{}': out+=nxt; i+=2; continue
                if nxt in '#%&$_': out+=nxt; i+=2; continue
                raise ValueError(s[i:i+10])
            name=m.group(1); i+=m.end()
            if name in('text','operatorname','mathbb','mathcal','mathrm','mathbf'):
                a,i=arg(s,i); out+=a if name=='text' else conv(a); continue
            if name in('frac','tfrac','dfrac'):
                a,i=arg(s,i); b,i=arg(s,i); a=conv(a); b=conv(b)
                out+=wrap(a)+'/'+wrap(b); continue
            if name=='binom':
                a,i=arg(s,i); b,i=arg(s,i); out+='binom('+conv(a)+', '+conv(b)+')'; continue
            if name=='substack':
                a,i=arg(s,i); out+=', '.join(conv(x) for x in a.split('\\\\')); continue
            if name=='pmod':
                a,i=arg(s,i); out=out.rstrip(' ')+' (mod '+conv(a)+')'; continue
            if name=='bmod':
                out=out.rstrip(' ')+' mod '
                while i<len(s) and s[i]==' ': i+=1
                continue
            if name=='lim':
                lo=None
                if i<len(s) and s[i]=='_': a,i=arg(s,i+1); lo=conv(a)
                out+=('lim('+lo+') ') if lo else 'lim '
                continue
            if name=='sqrt':
                a,i=arg(s,i); out+='sqrt('+conv(a)+')'; continue
            if name in('bar','overline'):
                a,i=arg(s,i); out+='conj('+conv(a)+')'; continue
            if name=='hat':
                a,i=arg(s,i); out+='hat('+conv(a)+')'; continue
            if name=='underbrace':
                a,i=arg(s,i); out+=conv(a); continue
            if name in('sum','prod','int','iint'):
                word={'sum':'sum','prod':'prod','int':'integral','iint':'double integral'}[name]
                lo=hi=None
                while i<len(s) and s[i] in '_^':
                    which=s[i]; a,i=arg(s,i+1)
                    if which=='_': lo=conv(a)
                    else: hi=conv(a)
                if lo is not None and hi is not None:
                    lo=lo.replace(' = ','=')
                    out+=f'{word}({lo} to {hi})'
                elif lo is not None: out+=f'{word}({lo})'
                else: out+=word
                out+=' '; continue
            if name in('langle',):
                out+='<'
                while i<len(s) and (s[i]==' ' or s[i:i+2] in ('\\,','\\;','\\!')): i+=1 if s[i]==' ' else 2
                continue
            if name in('rangle',): out=out.rstrip(' ')+'>'; continue
            if name in('lfloor',):
                j=s.index('\\rfloor',i); out+='floor('+conv(re.sub(r'\\right\s*$','',s[i:j]))+')'; i=j+7; continue
            if name in('quad','qquad'): out+='  '; continue
            if name=='big' and s[i:i+1]=='|':
                # restriction bar
                i+=1; a,i=arg(s,i+1) if s[i:i+1]=='_' else ('',i); out=out.rstrip(' ')+' restricted to '+conv(a); continue
            if name in DROP:
                if name=='Big' and s[i:i+1]=='|': 
                    # evaluation bar
                    i+=1; a,i=arg(s,i+1) if s[i]=='_' else ('',i); out+=' at '+conv(a); 
                continue
            if name in('begin','end'):
                a,i=arg(s,i)
                if name=='begin' and a=='array': a2,i=arg(s,i)
                continue
            if name in OPS:
                out=out.rstrip(' ') if OPS[name].startswith(' ') else out
                out+=OPS[name]; 
                while OPS[name].endswith(' ') and i<len(s) and s[i]==' ': i+=1
                continue
            word=GREEK.get(name,name)
            if out and (out[-1].isalpha() or out[-1]==')' or (out[-1].isdigit() and word!='pi')): out+=' '
            out+=word
            if i<len(s) and (s[i].isalpha() or s[i]=='\\') and not re.match(r'\\(bigl|left|nolimits|bigr|right|,|;|rangle|le|ge|ne|in|to|mapsto|cdot|times|quad|qquad|approx|\\|\}|\|)',s[i:]) and not re.match(r'\\[,; }|\\]',s[i:]): out+=' '
            continue
        if c in '_^':
            a,j=arg(s,i+1); a2=conv(a) if a.startswith('\\') or len(a)>1 else a
            a2=a2.strip()
            if re.fullmatch(r"\d+[A-Za-z]+",a2) or re.fullmatch(r"[A-Za-z]\d+",a2): a2='('+a2+')'
            bare=re.fullmatch(r"[A-Za-z0-9']+|[+*-]",a2) or (a2.startswith('(') and a2.endswith(')') and a2.count('(')==1)
            out+=c+(a2 if bare else '('+a2+')'); i=j; continue
        if c=='{':
            a,i=grab(s,i); out+=conv(a); continue
        if c=='|':
            j=s.find('|',i+1)
            if j>0: out+='abs('+conv(s[i+1:j])+')'; i=j+1; continue
        if c=='&': out+=' | '; i+=1; continue
        out+=c; i+=1
    out=re.sub(r'(?<=[A-Za-z0-9)])conj\(',r'*conj(',out)
    out=re.sub(r'(_\d+)(?=[A-Za-z])',r'\1 ',out)
    out=out.replace('+- ','+-')
    out=out.replace('^*','*')
    out=re.sub(r' +',' ',out).strip()
    out=out.replace('( ','(').replace(' )',')').replace(' ,',',').replace(' ;',';')
    return out
def line(L):
    parts=re.split(r'(\$\$.+?\$\$|\$.+?\$)',L)
    out=''
    for p in parts:
        if p.startswith('$$') and p.endswith('$$') and len(p)>4:
            d=conv(p[2:-2])
            if d.startswith('- ') and not out.strip(): d='-'+d[2:]
            out+=d
        elif p.startswith('$') and p.endswith('$') and len(p)>2: out+=conv(p[1:-1])
        else:
            p=p.replace('**','')
            p=re.sub(r'(?<![*\w])\*([^*\s][^*]*?)\*(?![*\w])',r'\1',p)
            out+=p
    return out
if __name__=='__main__':
    _lines=sys.stdin.read().split('\n')
if _lines and _lines[-1]=='': _lines.pop()
for L in _lines: print(line(L))
