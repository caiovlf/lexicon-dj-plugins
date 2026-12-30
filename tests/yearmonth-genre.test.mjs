import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const dir = new URL('../lexicon-year-month-genre/', import.meta.url)
const config = JSON.parse(readFileSync(new URL('config.json', dir), 'utf8'))
const [action] = config.actions
const source = readFileSync(new URL(action.id + '.js', dir), 'utf8')
const AsyncFunction = (async function () {}).constructor
const execute = new AsyncFunction('_vars', '_library', '_helpers', '_ui', source)
const folderName = 'Year-Month Added + Genre'
const categories = [{ id: 1, label: 'Year-Month Added' }, { id: 2, label: 'Outros' }]
const tags = [
  { id: 10, categoryId: 1, label: '2026-12' },
  { id: 11, categoryId: 1, label: '2026-11' },
  { id: 12, categoryId: 1, label: '2026-10' },
  { id: 13, categoryId: 1, label: '2026-13' },
  { id: 14, categoryId: 2, label: '2026-12' },
  { id: 15, categoryId: 1, label: '2026-12' }
]
function song(id, key, energy, genre = 'House', marks = [10]) {
  return Object.freeze({ id, key, energy, genre, tags: Object.freeze(marks), title: 'Título ' + id })
}

// A criação retorna o ID. Só os objetos em playlistsAll aceitam a gravação de trackIds.
function library() {
  const playlists = []
  const metadata = new Map()
  const writes = []
  const progress = []
  const reads = []
  const logs = []
  function seed(name, type, parentId = null, tracks = [], folderType = null) {
    let ids = tracks.map(t => t.id)
    for (const track of tracks) {
      metadata.set(track.id, track)
    }
    const p = {
      id: playlists.length + 100, name, type, parentId, folderType,
      async getTrackIds() { return Object.freeze(ids.slice()) },
      async getTracks() {
        reads.push(p.id)
        return ids.map(id => metadata.get(id)).filter(Boolean)
      },
      get trackIds() { return ids.slice() },
      set trackIds(values) {
        assert.equal(String(type), '2')
        assert.ok(values.length > 0, 'Tentou gravar uma playlist vazia')
        writes.push(p.id)
        ids = values.slice()
      }
    }
    playlists.push(p)
    return p
  }
  const api = {
    playlist: {
      async create({ name, type, parentId }) {
        assert.ok(['1', '2'].includes(type))
        if (type === '2') {
          assert.ok(playlists.some(p => p.id === parentId && p.type === '1'))
        }
        return { id: seed(name, type, parentId).id }
      }
    }
  }
  async function apply(selection, overrides = {}) {
    for (const track of selection) {
      metadata.set(track.id, track)
    }
    const lines = []
    await execute({
      tracksSelected: Object.freeze(selection.slice()), playlistsAll: playlists,
      customTagCategories: categories, customTags: tags, ...overrides
    }, api, {
      Report: msg => lines.push(msg),
      Log: msg => logs.push(structuredClone(msg))
    }, { progress: n => progress.push(n) })
    assert.ok(playlists.filter(p => p.type === '2' && writes.includes(p.id)).every(p => p.trackIds.length))
    return lines.join('\n')
  }
  return { playlists, writes, progress, reads, seed, apply, metadata, logs }
}

test('evita o modo exclusivo do Lexicon 1.12.12 e mantém uma execução por vez', () => {
  assert.equal(action.config.exclusive, false)
  assert.equal(action.config.allowParallel, false)
})

test('registra o início, o agrupamento e o fim com mensagens de texto', async () => {
  const db = library()
  await db.apply([song(1, '8A', 6)])
  assert.match(db.logs[0], /Início/)
  assert.ok(db.logs.some(line => line.includes('Grupos encontrados — 1')))
  assert.match(db.logs.at(-1), /Fim/)
  assert.ok(db.logs.every(line => typeof line === 'string'))
})

test('o nome da ação contém apenas caracteres aceitos pelo Lexicon', () => {
  for (const item of config.actions) {
    assert.match(item.name, /^[a-zA-Z0-9. _():-]+$/)
  }
})

test('permissões de escrita limitadas à criação de playlists e às suas faixas', () => {
  assert.equal(config.actions.length, 1)
  assert.deepEqual(action.config.permissions, {
    track: { read: ['selected'] },
    customTag: { read: ['all'] },
    playlist: { read: ['all'], modify: ['all'], modifyFields: ['tracks'], create: true }
  })
})

test('cria uma única pasta e somente os pares mês/gênero encontrados', async () => {
  const db = library()
  const report = await db.apply([
    song(1, '1B', 2), song(2, '1A', 9, '  house '),
    song(3, '2A', 1, 'Tech House', [11]),
    song(4, '2B', 1, 'Tech  House', [11]), song(5, '3A', 6, 'Drum & Bass', [14])
  ])
  assert.deepEqual(db.playlists.map(p => [p.name, p.parentId, p.trackIds]), [
    [folderName, null, []],
    ['2026-11 - Tech House', 100, [3, 4]],
    ['2026-12 - House', 100, [2, 1]]
  ])
  assert.match(report, /criadas — 2/)
})

test('seleção vazia, categoria ausente e valores inválidos não criam nem pasta', async () => {
  const db = library()
  await db.apply([])
  await db.apply([song(1, '1A', 1)], { customTagCategories: [] })
  await db.apply([
    song(2, '1A', 3, '   '), song(3, '1A', 4, 'Dub', [13, 14]),
    song(4, '1A', 5, 'Dub', []), song(null, '1A', 3), { id: 5, genre: 'House', tags: null }
  ])
  assert.deepEqual(db.playlists, [])
})

test('cada mês da faixa participa uma vez, mesmo com várias tags iguais e seleção repetida', async () => {
  const db = library()
  const t = song(1, '1A', 2, 'House', [10, 11, 10, 15, 14])
  await db.apply([t, t])
  assert.deepEqual(db.playlists.slice(1).map(p => [p.name, p.trackIds]), [
    ['2026-11 - House', [1]], ['2026-12 - House', [1]]
  ])
})

test('ordena as 24 tonalidades em Camelot intercalado, inclusive em Open Key e notação musical', async () => {
  const db = library()
  const musical = ['A♭m', 'B', 'Eb minor', 'F#', 'Bbm', 'D♭', 'Fm', 'Ab', 'Cm', 'Eb', 'Gm', 'Bb',
    'Dm', 'F', 'A minor', 'C major', 'Em', 'G', 'Bm', 'D', 'F♯m', 'A', 'C#m', 'E']
  const tracks = []
  const expected = []
  for (let i = 0; i < 24; i++) {
    const n = Math.floor(i / 2) + 1
    const camelot = String(n).padStart(2, '0') + (i % 2 ? 'B' : 'A')
    const open = ((n + 4) % 12 + 1) + (i % 2 ? 'D' : 'M')
    tracks.push(song(100 + i, camelot, 8), song(200 + i, open, 5), song(300 + i, musical[i], 1))
    expected.push(300 + i, 200 + i, 100 + i)
  }
  await db.apply(tracks.reverse())
  assert.deepEqual(db.playlists[1].trackIds, expected)
})

test('Energy crescente numérica, zero válido, ausentes por último e empates estáveis', async () => {
  const db = library()
  await db.apply([
    song(1, '8A', null), song(2, '8A', '10'), song(3, '1m', 0), song(4, '8a', '2'),
    song(5, '8A', ''), song(6, 'Am', 2), song(7, '8B', 0), song(8, null, 1), song(9, '?', 0)
  ])
  assert.deepEqual(db.playlists[1].trackIds, [3, 4, 6, 2, 1, 5, 7, 9, 8])
})

test('preserva músicas fora da seleção, ordena todas e não grava de novo sem alterações', async () => {
  const db = library()
  const root = db.seed('Raiz', '1', null, [], '1')
  const folder = db.seed(folderName, '1', root.id)
  const old = song(80, '10A', 1)
  const first = song(10, '2A', 8)
  const list = db.seed('2026-12 - HOUSE', '2', folder.id, [old, first])
  const other = db.seed('2026-11 - House', '2', folder.id, [old, first])
  const added = song(12, '2A', 4)
  await db.apply([added, first])
  assert.deepEqual(list.trackIds, [12, 10, 80])
  assert.deepEqual(other.trackIds, [80, 10])
  const report = await db.apply([added, first])
  assert.match(report, /já completas — 1/)
  assert.deepEqual(db.writes, [list.id])
  assert.deepEqual(db.reads, [list.id, list.id])
  assert.equal(db.playlists.length, 4)
})

test('reordena sem incluir faixas se apenas Energy mudou e mantém IDs sem metadados', async () => {
  const db = library()
  const folder = db.seed(folderName, '1')
  const p = db.seed('2026-12 - House', '2', folder.id, [song(1, '9A', 2), song(2, '9A', 3), song(4)])
  db.metadata.delete(4)
  await db.apply([song(1, '9A', 5)])
  assert.deepEqual(p.trackIds, [2, 1, 4])
})

test('respeita pastas externas, Smartlists e nomes ambíguos', async () => {
  const db = library()
  const other = db.seed('Manual', '1')
  const nested = db.seed(folderName, '1', other.id)
  const unrelated = db.seed('2026-12 - House', '2', nested.id, [song(8, '1A', 3)])
  const folder = db.seed(folderName, '1')
  db.seed('2026-12 - Funk', '3', folder.id)
  db.seed('2026-12 - Disco', '2', folder.id, [song(7, '1A', 3)])
  db.seed('2026-12 - Disco', '2', folder.id, [song(6, '1A', 3)])
  const report = await db.apply([song(1, '1A', 2), song(2, '1A', 2, 'Funk'), song(3, '1A', 2, 'Disco')])
  assert.match(report, /Funk/)
  assert.match(report, /Disco/)
  assert.deepEqual(unrelated.trackIds, [8])
  assert.equal(db.playlists.at(-1).parentId, folder.id)
  assert.deepEqual(db.writes, [db.playlists.at(-1).id])
})

test('nome da pasta ambíguo na raiz interrompe antes de gravar', async () => {
  const db = library()
  db.seed(folderName, '1')
  db.seed(folderName, '1')
  await assert.rejects(db.apply([song(1, '1A', 2)]), /única pasta/)
  assert.equal(db.playlists.length, 2)
  assert.equal(db.writes.length, 0)
})

test('10 mil músicas em duas execuções sem duplicações nem playlists vazias', async () => {
  const db = library()
  const tracks = Array.from({ length: 10000 }, (_, i) => song(i + 1, i % 2 ? '2A' : '10B', i % 11, 'G' + (i % 25)))
  await db.apply(tracks)
  await db.apply(tracks)
  assert.equal(db.playlists.length, 26)
  assert.equal(db.writes.length, 25)
  assert.equal(db.progress.at(-1), 1)
  assert.equal(db.reads.length, 0)
  assert.ok(db.playlists.slice(1).every(p => p.trackIds.length === 400 && new Set(p.trackIds).size === 400))
})
