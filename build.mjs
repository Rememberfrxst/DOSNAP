import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const read = (f) => readFileSync(f, 'utf8')
const code = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  loader: { '.webp': 'dataurl', '.wav': 'binary', '.jpg': 'dataurl' },
  minify: true,
  write: false,
  plugins: [
    {
      name: 'car-compression',
      setup(ctx) {
        ctx.onLoad({ filter: /\.glb$/ }, ({ path }) => ({
          loader: 'binary',
          contents: gzipSync(readFileSync(path), { level: 9 }),
        }))
      },
    },
  ],
})
let html = read('src/index.html')
  .replace('/*CSS*/', () =>
    ['tokens', 'style', 'panels', 'interface', 'drive-button']
      .map((f) => read('src/' + f + '.css'))
      .join('\n'),
  )
  .replace('/*JS*/', () =>
    code.outputFiles[0].text.replaceAll('</script', '<\\/script'),
  )
html = html.replace(
  /FONT\(([^)]+)\)/g,
  (_, font) =>
    'data:font/woff2;base64,' +
    readFileSync(
      'node_modules/@fontsource/' +
        font.split('-latin')[0] +
        '/files/' +
        font +
        '.woff2',
    ).toString('base64'),
)
const licenses = [
  'three',
  'fflate',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
]
  .map((pkg) => read('node_modules/' + pkg + '/LICENSE'))
  .join('\n')
writeFileSync('index.html', html + '\n<!--\n' + licenses + '\n-->')
