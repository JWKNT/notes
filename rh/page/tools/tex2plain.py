"""Read one chapter on stdin and emit its plain UTF-8 copy, one line per line.

The notation is deliberately literal. A bar can mean a closure, a limit or
conjugation, and vertical bars also occur in restrictions and cardinalities.
Keep the accents, delimiters and different alphabets instead of guessing.
"""
import re
import sys

SYMBOLS = {
    'alpha': 'α', 'beta': 'β', 'gamma': 'γ', 'delta': 'δ', 'epsilon': 'ϵ',
    'varepsilon': 'ε', 'zeta': 'ζ', 'eta': 'η', 'theta': 'θ', 'kappa': 'κ',
    'lambda': 'λ', 'mu': 'μ', 'nu': 'ν', 'xi': 'ξ', 'pi': 'π', 'rho': 'ρ',
    'sigma': 'σ', 'tau': 'τ', 'phi': 'ϕ', 'varphi': 'φ', 'chi': 'χ',
    'psi': 'ψ', 'omega': 'ω', 'Gamma': 'Γ', 'Delta': 'Δ', 'Xi': 'Ξ',
    'Lambda': 'Λ', 'Sigma': 'Σ', 'Phi': 'Φ', 'Psi': 'Ψ', 'Omega': 'Ω',
    'ell': 'ℓ', 'partial': '∂', 'nabla': '∇', 'infty': '∞', 'varnothing': '∅',
    'ldots': '…', 'cdots': '⋯', 'vdots': '⋮', 'circ': '∘', '|': '‖',
    'langle': '⟨', 'rangle': '⟩', 'lfloor': '⌊', 'rfloor': '⌋',
    'lceil': '⌈', 'rceil': '⌉', 'backslash': '∖', 'dagger': '†',
}
OPERATORS = {
    'le': '≤', 'ge': '≥', 'ne': '≠', 'neq': '≠', 'in': '∈', 'notin': '∉',
    'ni': '∋', 'mid': '∣', 'nmid': '∤', 'to': '→', 'longrightarrow': '→',
    'leftrightarrow': '↔', 'mapsto': '↦', 'longmapsto': '↦',
    'hookrightarrow': '↪', 'rightsquigarrow': '⇝', 'implies': '⇒',
    'Longrightarrow': '⇒', 'iff': '⇔', 'Longleftrightarrow': '⇔',
    'downarrow': '↓', 'uparrow': '↑', 'approx': '≈', 'pm': '±',
    'oplus': '⊕', 'otimes': '⊗', 'ltimes': '⋉', 'times': '×', 'cdot': '·',
    'equiv': '≡', 'sim': '∼', 'simeq': '≃', 'asymp': '≍', 'll': '≪', 'gg': '≫',
    'subseteq': '⊆', 'subset': '⊂', 'supset': '⊃', 'setminus': '∖',
    'cup': '∪', 'cap': '∩', 'vee': '∨', 'bmod': 'mod',
    'sum': '∑', 'prod': '∏', 'int': '∫', 'iint': '∬', 'bigotimes': '⨂',
    'bigoplus': '⨁', 'bigcup': '⋃',
}
FUNCTIONS = set('log exp lim liminf limsup min max sup inf arg deg dim det ker '
                'cos sin arctan sinh cosh tanh coth Pr ord'.split())
ACCENTS = {'bar': 'bar', 'overline': 'bar', 'widehat': 'hat', 'hat': 'hat',
           'widetilde': 'tilde', 'sqrt': 'sqrt'}
ALPHABETS = {
    'mathcal': str.maketrans('ABCDEFGHIJKLMNOPQRSTUVWXYZ', '𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵'),
    'mathbb': str.maketrans('ABCDEFGHIJKLMNOPQRSTUVWXYZ', '𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ'),
    'mathfrak': str.maketrans('abcdefghijklmnopqrstuvwxyz', '𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷'),
    'mathbf': str.maketrans('1Dbdr', '𝟏𝐃𝐛𝐝𝐫'),
    'mathsf': str.maketrans('Tt', '𝖳𝗍'),
}
SKIP = set('big bigl bigr left right Big nolimits displaystyle hline rm !'.split())
TOKEN = re.compile(r'\\([a-zA-Z]+|.)|.')
MATH = re.compile(r'(\$\$.+?\$\$|\$[^$]+\$)')


def argument(tex, i):
    """One TeX token or balanced group. Escaped braces are ordinary tokens."""
    while tex[i].isspace():
        i += 1
    if tex[i] != '{':
        token = TOKEN.match(tex, i)
        return token[0], token.end()
    depth = 1
    for token in TOKEN.finditer(tex, i + 1):
        if token[0] == '{':
            depth += 1
        elif token[0] == '}':
            depth -= 1
            if depth == 0:
                return tex[i + 1:token.start()], token.end()
    raise ValueError(f'Unclosed math group in {tex!r}')


def grouped(value):
    return value if len(value) == 1 or value.isdecimal() else '(' + value + ')'


def word(out, name, tail):
    left = ' ' if out[-1:].isalnum() or out.endswith((')', ']', '}', "'")) else ''
    right = ' ' if tail and (tail[0].isalnum() or tail[0] in '\\{|') else ''
    return left + name + right


def conv(tex):
    out = ''
    i = 0
    env = None
    while i < len(tex):
        token = TOKEN.match(tex, i)
        name = token[1]
        i = token.end()
        if token[0] == '{':
            arg, i = argument(tex, i - 1)
            out += conv(arg)
        elif token[0] in '_^':
            arg, i = argument(tex, i)
            value = conv(arg)
            # Distinguish a_i followed by j from a_{ij}, and ord_v 0 from ord_{v0}.
            if re.fullmatch(r'\\(?:rm |mathrm\{|text\{)[a-zA-Z]+\}?', arg) or arg == r'\log':
                script = value
            else:
                script = grouped(value)
            out = out.rstrip() + token[0] + script
            if i < len(tex) and (tex[i].isalnum() or tex[i] in '\\{'):
                out += ' '
        elif token[0] == '&':
            if env == 'cases':
                out = out.rstrip(' ,') + ', '
            else:
                out += {'pmatrix': ', ', 'array': ' │ '}.get(env, ' ')
        elif name is None:
            out += token[0]
        elif name in SYMBOLS:
            out += SYMBOLS[name]
        elif name in OPERATORS:
            out += ' ' + OPERATORS[name] + ' '
        elif name in FUNCTIONS:
            out += word(out, name, tex[i:])
        elif name in SKIP:
            continue
        elif name in (',', ';', ' ', 'quad', 'qquad'):
            out += ' '
        elif name in '{}#%&_':
            out += name
        elif name == '\\':
            if env == 'aligned':
                out += ' '
            elif env == 'pmatrix':
                out = out.rstrip() + '], ['
            else:
                out += ' ; '
        elif name in ('begin', 'end'):
            kind, i = argument(tex, i)
            if name == 'begin':
                env = kind
                if kind == 'array':
                    _, i = argument(tex, i)
                out += {'pmatrix': '([', 'cases': '{ '}.get(kind, '')
            else:
                env = None
                out = out.rstrip(' ;') + {'pmatrix': '])', 'cases': ' }'}.get(kind, '')
        elif name in ('frac', 'tfrac', 'dfrac', 'binom'):
            a, i = argument(tex, i)
            b, i = argument(tex, i)
            if name == 'binom':
                out += f' binom({conv(a)}, {conv(b)})'
            else:
                fraction = grouped(conv(a)) + '/' + grouped(conv(b))
                # log(a/b) must not become log(a)/b. Keep the quotient together
                # next to a factor or exponent as well.
                tail = re.sub(r'^(?:\s|\\[,!; ])+', '', tex[i:])
                before = re.search(r'[A-Za-z]+$', out.rstrip())
                if (out[-1:].isalnum() or out.endswith((')', '/'))
                        or (before and before[0] in FUNCTIONS)
                        or tail.startswith(('^', '_', '/', '(', '[', r'\left'))
                        or tail[:1].isalnum()):
                    fraction = '(' + fraction + ')'
                    if before and before[0] in FUNCTIONS:
                        out = out.rstrip()
                out += fraction
                if i < len(tex) and (tex[i].isalnum() or tex[i] in '\\{'):
                    out += ' '
        elif name in ALPHABETS:
            arg, i = argument(tex, i)
            out += conv(arg).translate(ALPHABETS[name])
        elif name in ('operatorname', 'mathrm'):
            arg, i = argument(tex, i)
            out += word(out, conv(arg), tex[i:])
        elif name == 'text':
            arg, i = argument(tex, i)
            out += line(arg)
        elif name == 'sqrt' and tex.startswith('[', i):
            end = tex.index(']', i)
            degree = conv(tex[i + 1:end])
            arg, i = argument(tex, end + 1)
            out += word(out, 'root(' + degree + ', ' + conv(arg) + ')', tex[i:])
        elif name in ACCENTS:
            arg, i = argument(tex, i)
            out += word(out, ACCENTS[name] + '(' + conv(arg) + ')', tex[i:])
        elif name == 'pmod':
            arg, i = argument(tex, i)
            out += ' (mod ' + conv(arg) + ')'
        elif name == 'substack':
            arg, i = argument(tex, i)
            out += ', '.join(conv(row) for row in arg.split('\\\\'))
        elif name == 'xrightarrow':
            arg, i = argument(tex, i)
            out += ' —[' + conv(arg) + ']→ '
        elif name == 'underbrace':
            arg, i = argument(tex, i)
            out += '(' + conv(arg) + ')'
            if match := re.match(r'\s*_', tex[i:]):
                label, i = argument(tex, i + match.end())
                out += ' [' + conv(label) + ']'
        else:
            raise ValueError(f'Unsupported command {token[0]} in {tex!r}')
    out = re.sub(r' +', ' ', out).strip()
    out = re.sub(r'([({⌊⌈⟨]) | (?=[)}⌋⌉⟩,.;])', r'\1', out)
    out = re.sub(r' *(:?=:?|<|>) *', r' \1 ', out)
    return out.replace(',;', ';')


def line(source):
    result = []
    for part in MATH.split(source):
        if part.startswith('$$'):
            result.append(conv(part[2:-2]))
        elif part.startswith('$'):
            result.append(conv(part[1:-1]))
        else:
            result.append(re.sub(r'(?<![*\w])\*([^*\s][^*]*?)\*(?![*\w])',
                                 r'\1', part.replace('**', '')))
    return ''.join(result)


def publish():
    from pathlib import Path

    page = Path(__file__).resolve().parents[1]
    for source in (page / 'tex').glob('*.md'):
        if source.stem.isdecimal() or source.stem == 'parts':
            lines = source.read_text(encoding='utf-8').splitlines()
            text = ''.join(line(row) + '\n' for row in lines)
            (page.parent / source.name).write_text(text, encoding='utf-8')


if __name__ == '__main__':
    if sys.argv[1:] == ['--publish']:
        publish()
    else:
        for source in sys.stdin:
            print(line(source.rstrip('\n')))
