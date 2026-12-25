"""Build a deterministic source ZIP; check extracted application independently."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED
from tempfile import TemporaryDirectory
import hashlib
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    '.github/workflows/ci.yml', '.gitignore', 'LICENSE', 'README.md',
    'docs/ENGENHARIA_REVERSA.md', 'docs/FONTES.md',
    'docs/specs/atalho-atraso-mais-antigo.md', 'docs/specs/backup-utf8-estrito.md',
    'docs/specs/proxima-leitura-pendente.md', 'index.html', 'package-lock.json',
    'package.json', 'src/App.tsx', 'src/assets/DM-Sans-LICENSE.txt',
    'src/assets/dm-sans.woff2', 'src/backup.ts', 'src/canon.ts', 'src/dates.ts',
    'src/main.tsx', 'src/plan.ts', 'src/save-guard.ts', 'src/storage.ts',
    'src/style.css', 'tests/backup-reader.test.ts', 'tests/backup.test.ts',
    'tests/plan.test.ts', 'tests/save-guard.test.ts', 'tests/browser.mjs',
    'tsconfig.json', 'vite.config.ts', 'tools/notices.mjs', 'tools/package.py',
)

def build(path):
    with ZipFile(path, 'x', compression=ZIP_STORED) as z:
        for name in sorted(FILES):
            source = ROOT / name
            if not source.is_file() or source.is_symlink():
                raise ValueError('Manifesto inválido')
            info = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, source.read_bytes())
    return hashlib.sha256(path.read_bytes()).hexdigest()

def verify():
    with TemporaryDirectory() as temporary:
        base = Path(temporary)
        a, b = base/'a.zip', base/'b.zip'
        digest = build(a)
        assert digest == build(b) and a.read_bytes() == b.read_bytes()
        print(f'ZIP {a.stat().st_size} bytes SHA256 {digest}', flush=True)
        with ZipFile(a) as z:
            assert z.testzip() is None and set(z.namelist()) == set(FILES)
            z.extractall(base/'source')
        source = base/'source'
        for cmd in (['npm','ci','--prefer-offline'], ['npm','test'],
                    ['npm','run','build'], ['npm','run','test:browser']):
            subprocess.run(cmd, cwd=source, check=True)
        first = {p.relative_to(source/'dist'):hashlib.sha256(p.read_bytes()).hexdigest()
                 for p in (source/'dist').rglob('*') if p.is_file()}
        subprocess.run(['npm','run','build'], cwd=source, check=True)
        second = {p.relative_to(source/'dist'):hashlib.sha256(p.read_bytes()).hexdigest()
                  for p in (source/'dist').rglob('*') if p.is_file()}
        assert first == second
        assert len(list((source/'dist/licenses').glob('*.txt'))) == 5
        print('Build reproduzível com', len(first), 'arquivos e 5 licenças.')

if __name__ == '__main__':
    if len(sys.argv) == 1:
        verify()
    elif len(sys.argv) == 2:
        print(build(Path(sys.argv[1])))
    else:
        raise SystemExit('Uso: python tools/package.py [arquivo.zip]')
